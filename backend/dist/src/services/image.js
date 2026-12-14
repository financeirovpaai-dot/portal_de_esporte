"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.normalizeImage = void 0;
const normalizeImage = (value) => {
    if (value === undefined)
        return { valid: true };
    if (value === null || value === '')
        return { valid: true, value: null };
    if (typeof value !== 'string' || value.length > 1_400_000)
        return { valid: false };
    const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if (!match)
        return { valid: false };
    const data = Buffer.from(match[2], 'base64');
    if (data.length === 0 || data.length > 1_048_576)
        return { valid: false };
    const mime = match[1];
    const validSignature = mime === 'png'
        ? data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : mime === 'jpeg'
            ? data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff
            : data.length >= 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP';
    return validSignature ? { valid: true, value } : { valid: false };
};
exports.normalizeImage = normalizeImage;
