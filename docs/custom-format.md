# Custom data format

Pick **Custom** under Data Format and press the pencil button. The template is [Mustache](https://github.com/janl/mustache.js);
it is kept in this browser.

| Name                                                      | Value                                                |
| --------------------------------------------------------- | ---------------------------------------------------- |
| `{{#rects}}...{{/rects}}`                                 | one block per sprite                                 |
| `name`                                                    | sprite name                                          |
| `frame.x`, `frame.y`, `frame.w`, `frame.h`                | place on the sheet                                   |
| `rotated`, `trimmed`                                      | `true` or `false`                                    |
| `spriteSourceSize.x`, `.y`, `.w`, `.h`                    | the trimmed area inside the source image             |
| `sourceSize.w`, `sourceSize.h`                            | size of the source image                             |
| `first`, `last`                                           | set on the first and last sprite                     |
| `config.imageFile`, `config.imageName`, `config.format`   | sheet file, its name without extension, pixel format |
| `config.imageWidth`, `config.imageHeight`, `config.scale` | sheet size and export scale                          |

Formatters are written as `{{{name | jsonString}}}` or `{{frame.x | add: 2}}`: `add`, `subtract`, `multiply`, `divide`,
`jsonString`, `xmlEscape`, `cssClass`, `cssUrl`. Use three braces where the text must not be HTML-escaped.
The built-in templates in [the exporters folder](../src/client/resources/static/exporters) are working examples.
