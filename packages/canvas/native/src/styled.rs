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

/// What nodes can be drawn with.
pub struct Supplies<'a> {
    pub fonts: &'a Fonts,
    pub pictures: &'a Pictures,
    /// The emoji to draw as the pictures that `pictures` has for them, or as a box if it has none.
    pub emoji: &'a [Arc<str>],
}

/// The pictures that nodes need, and what no font has.
#[derive(Default)]
pub struct Needed {
    /// URLs, those that there is a picture for already included.
    pub pictures: BTreeSet<String>,
    /// Emoji that have no picture yet: those that no font has, and those that a font only has as a
    /// symbol while U+FE0F asks for an emoji, as in ❤️.
    pub emoji: Vec<String>,
    /// The fonts that have to be loaded first, and the characters that they are for.
    pub fonts: BTreeSet<usize>,
    unloaded: Vec<char>,
    /// The characters that no font has.
    characters: Vec<char>,
}

impl Supplies<'_> {
    /// Gives nodes their styles. Fails for all at once that is wrong with those: styles that don't
    /// exist, and fonts that aren't there.
    pub fn style(&self, node: Node, viewport: Viewport) -> Result<(RenderNode, Needed)> {
        let sources = self.pictures.iter().map(|(name, picture)| (name.clone(), picture.source()));
        let emoji = self.emoji.iter().map(|emoji| {
            let picture = self.pictures.get_key_value(emoji).map(|(name, _)| name.clone());
            (emoji.clone(), picture.unwrap_or_default())
        });
        let styled = PaintTreeOptions::builder()
            .viewport(viewport)
            .fonts(&self.fonts.registry())
            .font_families(self.fonts.default_family())
            .node(node)
            .images(sources.collect())
            .grapheme_images(emoji.collect())
            .build()
            .into_render_tree();

        let needs = styled.needs();
        let emoji = needs.fallbacks.iter().filter_map(|fallback| match fallback {
            Fallback::Emoji { grapheme } => Some(grapheme.clone()),
            Fallback::Text { .. } => None,
        });
        let needed = Needed {
            pictures: needs.images.clone(),
            emoji: emoji.collect(),
            fonts: needs.faces.clone(),
            unloaded: needs.pending_characters.clone(),
            characters: needs.missing_characters.clone(),
        };
        let problems = self.problems(&needs);

        if problems.is_empty() { Ok((styled, needed)) } else { Err(error(problems.join("\n"))) }
    }

    fn problems(&self, needs: &RenderNeeds) -> Vec<String> {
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
        problems.extend(
            (needs.unresolved_families.iter())
                .map(|family| format!("There is no font {family:?}: give it to createCanvas")),
        );
        problems
    }
}

impl Needed {
    /// The emoji that neither a picture nor a font can draw.
    pub fn missing_emoji(&self) -> impl Iterator<Item = &String> {
        self.emoji.iter().filter(|emoji| emoji.contains(&self.characters[..]))
    }

    /// What is drawn as an empty box: the emoji and the other characters that no font has.
    pub fn missing(&self) -> Vec<String> {
        let others = (self.characters.iter())
            .filter(|character| !self.emoji.iter().any(|emoji| emoji.contains(**character)));

        self.missing_emoji().cloned().chain(others.map(char::to_string)).collect()
    }

    /// What would be drawn if its font were loaded.
    pub fn unloaded(&self) -> Vec<String> {
        self.unloaded.iter().map(char::to_string).collect()
    }
}
