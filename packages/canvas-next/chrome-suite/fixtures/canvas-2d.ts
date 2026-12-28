import { drawing } from "../fixture.ts";
import type { FixtureGroup } from "../fixture.ts";
import { COLORS, MONO, REGULAR, SANS_FACES } from "../fonts.ts";

const canvas2d: FixtureGroup = {
  name: "canvas 2d",
  fixtures: [
    drawing("rectangles", [200, 120], (ctx) => {
      ctx.fillStyle = "#457b9d";
      ctx.fillRect(10, 10, 80, 60);
      ctx.clearRect(30, 25, 30, 20);
      ctx.strokeStyle = "#e63946";
      ctx.lineWidth = 5;
      ctx.strokeRect(105, 15, 70, 50);
      ctx.fillStyle = "rgba(255, 183, 3, 0.6)";
      ctx.fillRect(60, 50, 80.5, 40.5);
    }),
    drawing("paths with curves and arcs", [220, 140], (ctx) => {
      ctx.fillStyle = "#2a9d8f";
      ctx.beginPath();
      ctx.moveTo(20, 60);
      ctx.bezierCurveTo(20, 10, 90, 10, 90, 60);
      ctx.quadraticCurveTo(55, 100, 20, 60);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(150, 45, 32, 0.4, 5.2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(60, 110, 40, 16, 0.3, 0, 2 * Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(120, 130);
      ctx.arcTo(200, 130, 200, 90, 24);
      ctx.lineTo(200, 90);
      ctx.stroke();
    }),
    drawing("rounded rectangles", [220, 90], (ctx) => {
      ctx.fillStyle = "#e63946";
      ctx.beginPath();
      ctx.roundRect(10, 10, 80, 60, 16);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(110, 10, 90, 60, [30, 0, 10, 20]);
      ctx.stroke();
    }),
    drawing("the way round that rounded rectangles go", [330, 110], (ctx) => {
      ctx.lineWidth = 3;
      for (const [x, y, width, height] of [
        [10, 10, 90, 90],
        [210, 10, -90, 90],
        [230, 100, 90, -90],
      ] as const) {
        ctx.setLineDash([60, 10, 20, 10]);
        ctx.beginPath();
        ctx.roundRect(x, y, width, height, [8, 14, 20, 26]);
        ctx.lineTo(x + width / 2, y + height / 2);
        ctx.stroke();

        // A hole when it goes the other way round than what it is in.
        const left = Math.min(x, x + width) + 50;
        ctx.beginPath();
        ctx.rect(left, 50, 36, 36);
        ctx.roundRect(
          left + 18 - width / 9,
          68 - height / 9,
          width / 4.5,
          height / 4.5,
          4,
        );
        ctx.fill();
      }
    }),
    drawing("rounded rectangles without a size", [220, 60], (ctx) => {
      ctx.lineWidth = 6;
      for (const [x, y, width, height] of [
        [10, 15, 60, 0],
        [90, 10, 0, 40],
        [130, 30, 0, 0],
      ] as const) {
        ctx.beginPath();
        ctx.roundRect(x, y, width, height, 8);
        ctx.lineTo(x + 40, 50);
        ctx.stroke();
      }
    }),
    drawing("fill rules and self-crossing paths", [220, 110], (ctx) => {
      for (const [x, rule] of [
        [55, "nonzero"],
        [165, "evenodd"],
      ] as const) {
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const angle = (i * 4 * Math.PI) / 5 - Math.PI / 2;
          ctx.lineTo(x + 45 * Math.cos(angle), 55 + 45 * Math.sin(angle));
        }
        ctx.fill(rule);
      }
    }),
    drawing("line caps, joins and miter limits", [240, 130], (ctx) => {
      ctx.lineWidth = 12;
      (["butt", "round", "square"] as const).forEach((cap, i) => {
        ctx.lineCap = cap;
        ctx.beginPath();
        ctx.moveTo(20, 20 + i * 22);
        ctx.lineTo(80, 20 + i * 22);
        ctx.stroke();
      });
      ctx.lineCap = "butt";
      (["miter", "round", "bevel", "miter"] as const).forEach((join, i) => {
        ctx.lineJoin = join;
        ctx.miterLimit = i === 3 ? 1 : 10;
        ctx.beginPath();
        ctx.moveTo(110 + (i % 2) * 60, 50 + (i >> 1) * 60);
        ctx.lineTo(130 + (i % 2) * 60, 20 + (i >> 1) * 60);
        ctx.lineTo(150 + (i % 2) * 60, 50 + (i >> 1) * 60);
        ctx.stroke();
      });
    }),
    drawing("dashes", [200, 90], (ctx) => {
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 6]);
      ctx.strokeRect(10, 10, 80, 60);
      ctx.setLineDash([1, 9, 12]);
      ctx.lineDashOffset = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(145, 42, 32, 0, 2 * Math.PI);
      ctx.stroke();
    }),
    drawing("Path2D from SVG data, combined", [200, 100], (ctx, { Path2D }) => {
      const house = new Path2D("M12 2 2 12h3v10h6v-6h2v6h6V12h3z");
      ctx.save();
      ctx.scale(3.5, 3.5);
      ctx.fill(house);
      ctx.restore();
      const both = new Path2D();
      both.rect(100, 20, 40, 40);
      both.arc(150, 60, 24, 0, 2 * Math.PI);
      ctx.strokeStyle = "#e63946";
      ctx.lineWidth = 3;
      ctx.stroke(both);
    }),
    drawing("linear and radial gradients", [240, 100], (ctx) => {
      const line = ctx.createLinearGradient(10, 10, 110, 90);
      line.addColorStop(0, "#e63946");
      line.addColorStop(0.5, "#ffb703");
      line.addColorStop(1, "rgba(42, 157, 143, 0)");
      ctx.fillStyle = line;
      ctx.fillRect(10, 10, 100, 80);
      const round = ctx.createRadialGradient(165, 40, 5, 175, 50, 45);
      round.addColorStop(0, "#fff");
      round.addColorStop(1, "#1d3557");
      ctx.fillStyle = round;
      ctx.fillRect(130, 5, 90, 90);
    }),
    drawing("a conic gradient", [120, 120], (ctx) => {
      const cone = ctx.createConicGradient(0.5, 60, 60);
      cone.addColorStop(0, "#e63946");
      cone.addColorStop(0.5, "#ffb703");
      cone.addColorStop(1, "#e63946");
      ctx.fillStyle = cone;
      ctx.fillRect(10, 10, 100, 100);
    }),
    drawing(
      "patterns",
      [220, 100],
      async (ctx, { loadImage, images, DOMMatrix }) => {
        const image = await loadImage(images.pixels);
        ctx.imageSmoothingEnabled = false;
        const tile = ctx.createPattern(image, "repeat")!;
        tile.setTransform(new DOMMatrix([5, 0, 0, 5, 0, 0]));
        ctx.fillStyle = tile;
        ctx.fillRect(10, 10, 90, 80);
        const row = ctx.createPattern(image, "repeat-x")!;
        row.setTransform(new DOMMatrix([10, 0, 0, 10, 120, 20]));
        ctx.fillStyle = row;
        ctx.fillRect(110, 10, 100, 80);
      },
    ),
    drawing("transforms, saved and restored", [220, 140], (ctx) => {
      ctx.fillStyle = "#457b9d";
      ctx.save();
      ctx.translate(60, 60);
      ctx.rotate(0.35);
      ctx.fillRect(-40, -20, 80, 40);
      ctx.save();
      ctx.scale(0.5, 1.5);
      ctx.fillStyle = "#e63946";
      ctx.fillRect(-20, -20, 40, 40);
      ctx.restore();
      ctx.fillRect(50, -10, 12, 12);
      ctx.restore();
      ctx.transform(1, 0.3, 0, 1, 130, 20);
      ctx.fillRect(0, 0, 60, 40);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillRect(200, 120, 20, 20);
    }),
    drawing("the transform read back and set", [160, 90], (ctx) => {
      ctx.translate(20, 10);
      ctx.scale(2, 1);
      const matrix = ctx.getTransform();
      ctx.resetTransform();
      ctx.fillRect(0, 0, 10, 10);
      ctx.setTransform(matrix.translate(10, 10).rotate(15));
      ctx.fillRect(0, 0, 40, 40);
    }),
    drawing(
      "a path keeps the transform it was made under",
      [160, 100],
      (ctx) => {
        ctx.beginPath();
        ctx.translate(20, 20);
        ctx.rect(0, 0, 60, 40);
        ctx.scale(3, 1);
        ctx.lineWidth = 6;
        ctx.stroke();
      },
    ),
    drawing("clips, one within another", [160, 120], (ctx) => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(70, 60, 45, 0, 2 * Math.PI);
      ctx.clip();
      ctx.fillStyle = "#ffb703";
      ctx.fillRect(0, 0, 160, 120);
      ctx.beginPath();
      ctx.rect(60, 20, 80, 50);
      ctx.clip();
      ctx.fillStyle = "#e63946";
      ctx.fillRect(0, 0, 160, 120);
      ctx.restore();
      ctx.fillStyle = "#457b9d";
      ctx.fillRect(130, 90, 20, 20);
    }),
    drawing(
      "images, whole, scaled and in part",
      [320, 180],
      async (ctx, { loadImage, images }) => {
        const photo = await loadImage(images.photo);
        ctx.drawImage(photo, 5, 5);
        ctx.drawImage(photo, 250, 5, 60, 40);
        ctx.drawImage(photo, 80, 20, 100, 110, 250, 60, 60, 66);
      },
    ),
    drawing(
      "transparent and SVG images",
      [260, 110],
      async (ctx, { loadImage, images }) => {
        ctx.fillStyle = "#ffb703";
        ctx.fillRect(0, 30, 260, 40);
        ctx.drawImage(await loadImage(images.ring), 10, 10, 90, 90);
        ctx.globalAlpha = 0.7;
        ctx.drawImage(await loadImage(images.logo), 110, 10, 140, 84);
      },
    ),
    drawing(
      "an image scaled up, smooth and not",
      [220, 110],
      async (ctx, { loadImage, images }) => {
        const image = await loadImage(images.pixels);
        ctx.drawImage(image, 10, 10, 90, 90);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(image, 120, 10, 90, 90);
      },
    ),
    drawing(
      "an image scaled down, whole and in part",
      [590, 100],
      async (ctx, { loadImage, images }) => {
        const wall = await loadImage(images.wall);
        ctx.drawImage(wall, 5, 5, 100, 75);
        ctx.drawImage(wall, 40, 30, 240, 180, 115, 5, 60, 45);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(wall, 185, 5, 70, 52);
        ctx.drawImage(wall, 265, 5, 320, 40);
        ctx.scale(0.1, 0.1);
        ctx.drawImage(wall, 1150, 600);
      },
    ),
    drawing(
      "a photo stored on its side",
      [160, 110],
      async (ctx, { loadImage, images }) => {
        ctx.drawImage(await loadImage(images.rotated), 5, 5, 150, 100);
      },
    ),
    drawing("another canvas as image", [160, 100], (ctx, { createCanvas }) => {
      const other = createCanvas(40, 40);
      const to = other.getContext("2d")!;
      to.fillStyle = "#e63946";
      to.arc(20, 20, 18, 0, 2 * Math.PI);
      to.fill();
      for (let i = 0; i < 3; i++)
        ctx.drawImage(other, 10 + i * 45, 10 + i * 20);
    }),
    drawing("shadows", [220, 120], (ctx) => {
      ctx.shadowColor = "rgba(0, 0, 0, 0.6)";
      ctx.shadowBlur = 12;
      ctx.shadowOffsetX = 6;
      ctx.shadowOffsetY = 8;
      ctx.fillStyle = "#ffb703";
      ctx.fillRect(20, 20, 70, 60);
      ctx.lineWidth = 8;
      ctx.shadowBlur = 0;
      ctx.strokeRect(130, 25, 60, 50);
    }),
    drawing(
      "a shadow keeps its offset under a transform",
      [160, 120],
      (ctx) => {
        ctx.shadowColor = "#457b9d";
        ctx.shadowOffsetX = 12;
        ctx.translate(70, 60);
        ctx.rotate(0.8);
        ctx.scale(2, 1);
        ctx.fillStyle = "#e63946";
        ctx.fillRect(-20, -25, 40, 50);
      },
    ),
    drawing("global alpha", [160, 100], (ctx) => {
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "#e63946";
      ctx.fillRect(10, 10, 80, 60);
      ctx.fillStyle = "rgba(69, 123, 157, 0.5)";
      ctx.fillRect(50, 30, 80, 60);
    }),
    drawing("filters", [330, 90], async (ctx, { loadImage, images }) => {
      const photo = await loadImage(images.photo);
      ["blur(4px)", "grayscale(1)", "brightness(1.5) contrast(0.7)"].forEach(
        (filter, i) => {
          ctx.filter = filter;
          ctx.drawImage(photo, 10 + i * 105, 12, 96, 64);
        },
      );
    }),
    drawing("a filter in em of the font it is set with", [220, 90], (ctx) => {
      ctx.fillStyle = "#e63946";
      ctx.font = '40px "Suite Sans"';
      ctx.filter = "blur(0.1em)";
      ctx.font = '100px "Suite Sans"';
      ctx.fillRect(25, 20, 50, 50);
      ctx.filter = "drop-shadow(0.1em 0.1em 0 #457b9d)";
      ctx.fillRect(135, 20, 50, 50);
    }),
    drawing("a filter is undone by restore", [200, 90], (ctx) => {
      ctx.save();
      ctx.filter = "blur(5px)";
      ctx.fillRect(20, 20, 50, 50);
      ctx.restore();
      ctx.fillRect(120, 20, 50, 50);
    }),
    drawing("compositing", [400, 160], (ctx, { createCanvas }) => {
      const operations = [
        "source-over",
        "source-in",
        "source-out",
        "source-atop",
        "destination-over",
        "destination-in",
        "destination-out",
        "destination-atop",
        "lighter",
        "copy",
        "xor",
        "multiply",
        "screen",
        "overlay",
      ] as const;
      operations.forEach((operation, i) => {
        const cell = createCanvas(50, 70);
        const to = cell.getContext("2d")!;
        to.fillStyle = "#457b9d";
        to.fillRect(4, 4, 28, 40);
        to.globalCompositeOperation = operation;
        to.fillStyle = "#e63946cc";
        to.beginPath();
        to.arc(30, 44, 16, 0, 2 * Math.PI);
        to.fill();
        ctx.drawImage(cell, 10 + (i % 7) * 55, 5 + Math.floor(i / 7) * 75);
      });
    }),
    drawing("pixels read and put back", [120, 80], (ctx, { width, height }) => {
      ctx.fillStyle = "#e63946";
      ctx.fillRect(10, 10, 50, 50);
      const pixels = ctx.getImageData(0, 0, width, height);
      for (let i = 0; i < pixels.data.length; i += 4) {
        pixels.data[i + 2] = 255 - pixels.data[i + 2]!;
      }
      ctx.putImageData(pixels, 30, 10);
    }),
    drawing("text at each alignment", [240, 130], (ctx) => {
      ctx.font = '18px "Suite Sans"';
      ctx.fillStyle = "#ccc";
      ctx.fillRect(119.5, 0, 1, 130);
      ctx.fillStyle = "#1d3557";
      (["left", "center", "right", "start", "end"] as const).forEach(
        (align, i) => {
          ctx.textAlign = align;
          ctx.fillText(align, 120, 22 + i * 24);
        },
      );
    }),
    drawing("text at each baseline", [420, 60], (ctx) => {
      ctx.font = '18px "Suite Sans"';
      ctx.fillStyle = "#ccc";
      ctx.fillRect(0, 30, 420, 1);
      ctx.fillStyle = "#1d3557";
      (
        [
          "alphabetic",
          "top",
          "middle",
          "bottom",
          "hanging",
          "ideographic",
        ] as const
      ).forEach((baseline, i) => {
        ctx.textBaseline = baseline;
        ctx.fillText("Agx", 10 + i * 68, 30);
      });
    }),
    drawing("text filled with a gradient and stroked", [260, 120], (ctx) => {
      ctx.font = 'bold 48px "Suite Sans"';
      const fill = ctx.createLinearGradient(0, 0, 200, 0);
      fill.addColorStop(0, "#e63946");
      fill.addColorStop(1, "#ffb703");
      ctx.fillStyle = fill;
      ctx.fillText("Filled", 10, 50);
      ctx.lineWidth = 2;
      ctx.strokeText("Stroked", 10, 105);
    }),
    drawing(
      "see-through text in a made-up bold",
      [260, 110],
      (ctx) => {
        ctx.font = 'bold 48px "Suite Sans"';
        ctx.fillStyle = "#1d3557";
        ctx.globalAlpha = 0.4;
        ctx.fillText("Filled", 10, 48);
        ctx.strokeText("Stroked", 10, 98);
      },
      [REGULAR],
    ),
    drawing("text with letter spacing and a shadow", [260, 80], (ctx) => {
      ctx.font = '700 24px "Suite Sans"';
      ctx.letterSpacing = "6px";
      ctx.shadowColor = "#ffb703";
      ctx.shadowOffsetX = 3;
      ctx.shadowOffsetY = 3;
      ctx.fillText("FOR SALE", 10, 45);
    }),
    drawing(
      "text in each face",
      [260, 160],
      (ctx) => {
        [
          "400 24px 'Suite Sans'",
          "italic 24px 'Suite Sans'",
          "bold 24px 'Suite Sans'",
          "100 24px 'Suite Mono'",
          "650 24px 'Suite Mono'",
        ].forEach((font, i) => {
          ctx.font = font;
          ctx.fillText("Hamburgefonts", 10, 28 + i * 29);
        });
      },
      [...SANS_FACES, MONO],
    ),
    drawing("text as wide as it measures", [280, 90], (ctx) => {
      ctx.font = '26px "Suite Sans"';
      for (const [i, text] of ["AVATAR To. We", "€ 1.250.000"].entries()) {
        const { width } = ctx.measureText(text);
        ctx.fillStyle = "#ffe3a3";
        ctx.fillRect(10, 8 + i * 38, width, 32);
        ctx.fillStyle = "#000";
        ctx.fillText(text, 10, 33 + i * 38);
      }
    }),
    drawing("white space in text, all of it as spaces", [220, 50], (ctx) => {
      ctx.font = '24px "Suite Sans"';
      ctx.fillText("a\nb\tc\u2028d\u2029e  f", 10, 32);
    }),
    drawing("text in the box it says it fills", [220, 90], (ctx) => {
      ctx.font = 'italic 54px "Suite Sans"';
      const box = ctx.measureText("Quay");
      ctx.strokeStyle = "#e63946";
      ctx.strokeRect(
        20 - box.actualBoundingBoxLeft,
        60 - box.actualBoundingBoxAscent,
        box.actualBoundingBoxLeft + box.actualBoundingBoxRight,
        box.actualBoundingBoxAscent + box.actualBoundingBoxDescent,
      );
      ctx.fillText("Quay", 20, 60);
    }),
    drawing("text squeezed into a width", [220, 60], (ctx) => {
      ctx.font = '26px "Suite Sans"';
      ctx.fillText("Squeezed into less", 10, 38, 150);
    }),
    drawing("outlined text squeezed into a width", [220, 110], (ctx) => {
      const gradient = ctx.createLinearGradient(20, 0, 260, 0);
      gradient.addColorStop(0, "#e63946");
      gradient.addColorStop(1, "#1d3557");
      ctx.strokeStyle = gradient;
      ctx.font = '40px "Suite Sans"';
      ctx.strokeText("Outlined", 10, 45, 100);
      ctx.lineWidth = 6;
      ctx.strokeText("Outlined", 10, 95, 100);
    }),
    drawing(
      "a colour font, see-through, blended and with a shadow",
      [250, 150],
      (ctx) => {
        ctx.fillStyle = "#a8dadc";
        ctx.fillRect(0, 30, 250, 80);
        ctx.font = '48px "Suite Colors", "Suite Sans"';
        ctx.letterSpacing = "8px";
        ctx.fillText("ABi", 10, 60);
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = "rgba(29, 53, 87, 0.8)";
        ctx.fillText("ABi", 130, 60);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = "multiply";
        ctx.fillText("ABi", 10, 120);
        ctx.globalCompositeOperation = "source-over";
        ctx.shadowColor = "rgba(0, 0, 0, 0.5)";
        ctx.shadowOffsetX = 8;
        ctx.shadowOffsetY = 8;
        ctx.fillText("ABi", 130, 120);
      },
      [...SANS_FACES, COLORS],
    ),
    drawing(
      "a colour font between letters that it overlaps",
      [130, 80],
      (ctx) => {
        ctx.fillStyle = "#2a9d8f";
        ctx.font = '48px "Suite Colors", "Suite Sans"';
        // Has the "A" on a whole pixel, where Chrome puts any colour glyph.
        ctx.letterSpacing = "-9.66px";
        ctx.globalAlpha = 0.7;
        ctx.fillText("HAH", 12, 60);
      },
      [...SANS_FACES, COLORS],
    ),
    drawing(
      "a colour font in place of what was there",
      [130, 80],
      (ctx) => {
        ctx.fillStyle = "#a8dadc";
        ctx.fillRect(0, 20, 130, 40);
        ctx.font = '48px "Suite Colors", "Suite Sans"';
        ctx.letterSpacing = "8px";
        ctx.globalCompositeOperation = "copy";
        ctx.fillText("ABi", 10, 60);
      },
      [...SANS_FACES, COLORS],
    ),
    drawing("text turned and scaled", [200, 150], (ctx) => {
      ctx.translate(100, 75);
      ctx.rotate(-0.4);
      ctx.scale(1.5, 1);
      ctx.textAlign = "center";
      ctx.font = '30px "Suite Sans"';
      ctx.fillText("Turned", 0, 10);
    }),
  ],
};

export default canvas2d;
