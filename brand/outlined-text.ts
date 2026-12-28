/**
 * An SVG's `<text>` drawn as paths, so an image holds its letters' shapes and renders the same on
 * every machine: a rasterizer picks text's font from those installed, and Geist rarely is one.
 *
 * - The fonts are the static Geist packages, one file per weight: fontkit reads no variation of a
 *   WOFF2 font, the only format the site's variable ones come in.
 * - A source's text is a narrow form, read by pattern and refused when it is anything else, in place
 *   of an XML parser: a `<text>` gives `x`, `y`, `font-family`, `font-weight`, `font-size` and
 *   `fill`, with a `letter-spacing` in pixels if it has one, and holds text and `<tspan fill="…">`
 *   runs, each recolored, on its one baseline.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { create, type Font } from 'fontkit';

const textElement = /<text\b(?<attributes>[^>]*)>(?<content>.*?)<\/text>/gsu;
const run = /<tspan\b(?<attributes>[^>]*)>(?<recolored>.*?)<\/tspan>|(?<plain>[^<]+)/gsu;
const attribute = /(?<name>[\w-]+)="(?<value>[^"]*)"/gu;
const entity = /&(?<name>amp|lt|gt|quot|apos);/gu;
const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" } as const;

const requiredAttributes = ['x', 'y', 'font-family', 'font-weight', 'font-size', 'fill'] as const;
const textAttributes = [...requiredAttributes, 'letter-spacing'];
type RequiredAttribute = (typeof requiredAttributes)[number];

const fonts = new Map<string, Font>();

/** The font of a family at a weight, from its `@fontsource` package. */
function fontOf(family: string, weight: string): Font {
  const slug = family.toLowerCase().replaceAll(' ', '-');
  const file = `@fontsource/${slug}/files/${slug}-latin-${weight}-normal.woff2`;
  let font = fonts.get(file);
  if (!font) {
    const read = create(readFileSync(fileURLToPath(import.meta.resolve(file))));
    if (!('layout' in read)) {
      throw new Error(`${file} is a collection of fonts`);
    }
    font = read;
    fonts.set(file, font);
  }
  return font;
}

function attributesOf(text: string, allowed: readonly string[]): Map<string, string> {
  const attributes = new Map<string, string>();
  for (const { groups } of text.matchAll(attribute)) {
    const { name = '', value = '' } = groups ?? {};
    if (!allowed.includes(name)) {
      throw new Error(`a text's ${name} is not drawn: only ${allowed.join(', ')}`);
    }
    attributes.set(name, value);
  }
  return attributes;
}

function unescaped(text: string): string {
  return text.replace(entity, (_, name: keyof typeof entities) => entities[name]);
}

/** One `<text>` as a path per run of one color. */
function outlined(attributeText: string, content: string): string {
  const attributes = attributesOf(attributeText, textAttributes);
  const given = (name: RequiredAttribute): string => {
    const value = attributes.get(name);
    if (value === undefined) {
      throw new Error(`a text needs its ${name}`);
    }
    return value;
  };
  const font = fontOf(given('font-family'), given('font-weight'));
  const scale = Number(given('font-size')) / font.unitsPerEm;
  const baseline = Number(given('y'));
  const spacing = Number(attributes.get('letter-spacing') ?? 0);
  let pen = Number(given('x'));
  const paths: string[] = [];
  for (const { groups } of content.matchAll(run)) {
    const { attributes: recoloring = '', recolored, plain = '' } = groups ?? {};
    const text = unescaped(recolored ?? plain);
    const fill = attributesOf(recoloring, ['fill']).get('fill') ?? given('fill');
    const { glyphs, positions } = font.layout(text);
    let shapes = '';
    for (const [index, glyph] of glyphs.entries()) {
      if (glyph.id === 0) {
        throw new Error(`${given('font-family')} has no glyph for a character of "${text}"`);
      }
      shapes += glyph.path.scale(scale, -scale).translate(pen, baseline).toSVG();
      pen += (positions[index]?.xAdvance ?? 0) * scale + spacing;
    }
    paths.push(`<path fill="${fill}" d="${shapes}"/>`);
  }
  return paths.join('');
}

/** An SVG with each of its `<text>` elements replaced by its letters' outlines. */
export function withOutlinedText(svg: string): string {
  return svg.replace(textElement, (_, attributes: string, content: string) =>
    outlined(attributes, content),
  );
}
