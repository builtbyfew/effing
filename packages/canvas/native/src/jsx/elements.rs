//! The elements that JavaScript sends, as Takumi's nodes. JavaScript has run the components: what
//! is left is `{ tag, style?, attrs?, children? }`, where a child is an element or a text.

use std::{collections::BTreeMap, fmt};

use napi::Result;
use serde::{
    Deserialize, Deserializer,
    de::{MapAccess, Visitor, value::MapAccessDeserializer},
};
use takumi_core::{
    html::StylePresets,
    layout::node::{ImageData, ImageSourceInput, Node},
    resources::image::{ImageSource, SvgSource},
    style::{Style, StyleDeclaration, TextOverflow},
};

use crate::{error, image::check_images, text::compose};

/// What an element says of `text-overflow`, for the elements in it to have too: the property itself
/// goes no further, and is `clip` as well when nobody says so.
pub const DECLARED_TEXT_OVERFLOW: &str = "--declared-text-overflow";

type Attributes = BTreeMap<Box<str>, Box<str>>;

#[derive(Deserialize)]
struct Element {
    tag: Box<str>,
    style: Option<Style>,
    #[serde(default)]
    attrs: Attributes,
    #[serde(default)]
    children: Vec<Child>,
}

enum Child {
    Text(String),
    Element(Element),
}

/// The nodes of an element in JSON.
pub fn read(json: &str) -> Result<Node> {
    let element: Element = serde_json::from_str(json).map_err(|cause| {
        // serde_json has no other way to tell this from what `JSON.stringify` can't have written.
        if cause.to_string().starts_with("recursion limit") {
            return error("The elements are too deep in each other: 60 levels is what they can be");
        }
        error(format!("Can't read the elements: {cause}"))
    })?;
    element.into_node(&StylePresets::chromium())
}

impl Element {
    /// The element with the style Chrome gives its tag, below its own.
    fn into_node(self, presets: &StylePresets) -> Result<Node> {
        let Self { tag, style, mut attrs, mut children } = self;

        let mut node = match &*tag {
            "br" => Node::text("\n"),
            "img" => Node::image(ImageData {
                src: ImageSourceInput::Url(attrs.remove("src").unwrap_or_default().into()),
                width: None,
                height: None,
            }),
            "svg" => inline_svg(&attrs, children)?,
            _ => match (children.pop(), &children[..]) {
                (Some(Child::Text(text)), []) if !text.trim_ascii().is_empty() => Node::text(text),
                (last, _) => Node::container(
                    (children.into_iter().chain(last))
                        .map(|child| child.into_node(presets))
                        .collect::<Result<Vec<_>>>()?,
                ),
            },
        };

        if let Some(preset) = presets.get(&tag) {
            node = node.with_preset(preset.clone());
        }
        if let Some(style) = style {
            node = node.with_style(with_declared_text_overflow(style));
        }
        // What an `<svg>` has for its picture, of which the box has the same as `style`.
        attrs.remove("style");
        if !attrs.is_empty() {
            node = node.with_attributes(attrs);
        }
        Ok(node.with_tag_name(&*tag))
    }
}

fn with_declared_text_overflow(style: Style) -> Style {
    let declared = style.declarations.iter().rev().find_map(|declaration| match declaration {
        StyleDeclaration::TextOverflow(TextOverflow::Clip) => Some("clip"),
        StyleDeclaration::TextOverflow(_) => Some("ellipsis"),
        _ => None,
    });
    match declared {
        Some(value) => style
            .with(StyleDeclaration::CustomProperty(DECLARED_TEXT_OVERFLOW.into(), value.into())),
        None => style,
    }
}

impl Child {
    fn into_node(self, presets: &StylePresets) -> Result<Node> {
        match self {
            Self::Text(text) => Ok(Node::text(text)),
            Self::Element(element) => element.into_node(presets),
        }
    }

    /// Inside an SVG, where Takumi reads styles from the attributes and has no presets.
    fn into_svg_node(self) -> Node {
        match self {
            Self::Text(text) => Node::text(text),
            Self::Element(Element { tag, attrs, children, .. }) => svg_node(&tag, attrs, children),
        }
    }
}

fn svg_node(tag: &str, attrs: Attributes, children: Vec<Child>) -> Node {
    let children: Vec<_> = children.into_iter().map(Child::into_svg_node).collect();
    Node::container(children).with_tag_name(tag).with_attributes(attrs)
}

/// An `<svg>` among the elements: a picture that takes part in the layout as an `<img>` does.
fn inline_svg(attrs: &Attributes, children: Vec<Child>) -> Result<Node> {
    let root = svg_node("svg", attrs.clone(), children);
    // The second argument is only for a backend that writes the SVG to a file.
    let source = SvgSource::from_inline_element(&root, "").map_err(error)?;
    check_images(&source)?;

    Ok(Node::image(ImageData {
        src: ImageSourceInput::Loaded(ImageSource::from(source)),
        width: None,
        height: None,
    }))
}

/// A child is a string or an object; derived, serde would hold each in memory to try both.
impl<'de> Deserialize<'de> for Child {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> std::result::Result<Self, D::Error> {
        struct ChildVisitor;

        impl<'de> Visitor<'de> for ChildVisitor {
            type Value = Child;

            fn expecting(&self, formatter: &mut fmt::Formatter) -> fmt::Result {
                formatter.write_str("a text or an element")
            }

            fn visit_str<E>(self, text: &str) -> std::result::Result<Child, E> {
                Ok(Child::Text(compose(text)))
            }

            fn visit_map<A: MapAccess<'de>>(self, map: A) -> std::result::Result<Child, A::Error> {
                Element::deserialize(MapAccessDeserializer::new(map)).map(Child::Element)
            }
        }

        deserializer.deserialize_any(ChildVisitor)
    }
}
