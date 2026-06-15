import { container, text, v2Payload } from '../utils/componentsV2.js';

export function noticeComponents(
  message,
  { tone = 'info', title = 'Information', ephemeral = true } = {},
) {
  return v2Payload([container({ tone, components: [text(`# ${title}\n${message}`)] })], {
    ephemeral,
  });
}
