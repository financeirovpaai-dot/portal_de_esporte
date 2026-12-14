import { normalizeImage } from './image';

describe('normalizeImage', () => {
  it('accepts a JPEG data URL with a matching file signature', () => {
    const data = Buffer.from([0xff, 0xd8, 0xff, 0x00]).toString('base64');
    const image = `data:image/jpeg;base64,${data}`;

    expect(normalizeImage(image)).toEqual({ valid: true, value: image });
  });

  it('rejects a data URL with a mismatched file signature', () => {
    const data = Buffer.from('not an image').toString('base64');

    expect(normalizeImage(`data:image/png;base64,${data}`)).toEqual({ valid: false });
  });
});
