//! Nodes with their styles, and what they need to be drawn: fonts, and pictures.

use std::{collections::BTreeSet, sync::Arc};

use napi::Result;
use takumi_core::{
    layout::{
        needs::{Fallback, RenderNeeds},
        node::Node,
        tree::RenderNode,
    },
    paint_tree::PaintTreeOptions,
    style::IgnoredReason,
    viewport::Viewport,
};

use crate::{error, fonts::Fonts, image::Pictures};

const KEYCAP: char = '\u{20E3}';

/// What nodes can be drawn with.
pub struct Supplies<'a> {
    pub fonts: &'a Fonts,
    pub pictures: &'a Pictures,
    /// The emoji among the keys of `pictures`.
    pub emoji: &'a [Arc<str>],
}

/// The pictures that nodes can't do without.
#[derive(Default)]
pub struct Needed {
    /// URLs, those that there is a picture for already included.
    pub pictures: BTreeSet<String>,
    /// Emoji that have no picture yet: those that no font has, and those that a font only has as a
    /// symbol while U+FE0F asks for an emoji, as in ❤️.
    pub emoji: Vec<String>,
    /// The characters that no font has.
    characters: Vec<char>,
}

impl Supplies<'_> {
    /// Gives nodes their styles. Fails for all at once that no picture can help: styles that don't
    /// exist, and fonts and characters that aren't there.
    pub fn style(&self, node: Node, viewport: Viewport) -> Result<(RenderNode, Needed)> {
        let sources = self.pictures.iter().map(|(name, picture)| (name.clone(), picture.source()));
        let emoji = self.emoji.iter().map(|emoji| (emoji.clone(), emoji.clone()));
        let styled = PaintTreeOptions::builder()
            .viewport(viewport)
            .fonts(self.fonts.registry())
            .font_families(self.fonts.default_family())
            .node(node)
            .images(sources.collect())
            .grapheme_images(emoji.collect())
            .build()
            .into_render_tree();

        let needs = styled.needs();
        let emoji = needs.fallbacks.iter().filter_map(|fallback| match fallback {
            Fallback::Emoji { grapheme } => Some(grapheme.clone()),
            // 1⃣ is often written without the U+FE0F that makes it an emoji.
            Fallback::Text { grapheme } => grapheme.ends_with(KEYCAP).then(|| grapheme.clone()),
        });
        let needed = Needed {
            pictures: needs.images.clone(),
            emoji: emoji.collect(),
            characters: needs.missing_characters.clone(),
        };
        let problems = self.problems(&needs, &needed);

        if problems.is_empty() { Ok((styled, needed)) } else { Err(error(problems.join("\n"))) }
    }

    fn problems(&self, needs: &RenderNeeds, needed: &Needed) -> Vec<String> {
        let mut problems: Vec<_> = (needs.ignored_declarations.iter())
            .map(|style| match style.reason {
                IgnoredReason::InvalidValue => {
                    let (name, value) = (&style.property, &style.value);
                    format!("Can't read the value of the style {name}: {value:?}")
                }
                _ => format!("There is no style {}", style.property),
            })
            .collect();
        if self.fonts.is_empty() && !needs.missing_characters.is_empty() {
            problems.push("There is no font: give createCanvas one".into());
            return problems;
        }
        let characters = (needs.missing_characters.iter())
            .filter(|character| !needed.emoji.iter().any(|emoji| emoji.contains(**character)));

        problems.extend(
            (needs.unresolved_families.iter())
                .map(|family| format!("There is no font {family:?}: give it to createCanvas")),
        );
        problems.extend(characters.map(|character| {
            format!("No font has the character {character:?} (U+{:04X})", *character as u32)
        }));
        problems
    }
}

impl Needed {
    /// Fails when there still is an emoji that neither a picture nor a font can draw.
    pub fn no_emoji(&self) -> Result<()> {
        let missing: Vec<_> = (self.emoji.iter())
            .filter(|emoji| emoji.contains(&self.characters[..]))
            .map(String::as_str)
            .collect();

        match &missing[..] {
            [] => Ok(()),
            emoji => Err(error(format!("No font has the emoji {}", emoji.join(" ")))),
        }
    }
}
