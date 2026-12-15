export function hasTeacherPhoto(value) {
  return typeof value === 'string' && (value.startsWith('https://') || /^\/api\/teacher-photo\?id=[\w-]+&v=[\w-]+$/.test(value));
}

export function encodeJpegCanvas(canvas, maxLength) {
  for (const quality of [.83, .72, .60, .48, .36]) {
    const encoded = canvas.toDataURL('image/jpeg', quality).split(',')[1];
    if (encoded && encoded.length <= maxLength) return encoded;
  }
  throw Error('이미지 용량이 커요. 더 작은 파일을 골라주세요.');
}

export async function encodeJpegImage(file, maxSide = 360) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
    throw Error('8MB 이하의 JPEG, PNG, WebP 사진을 골라주세요.');
  }
  let bitmap;
  try { bitmap = await createImageBitmap(file); }
  catch { throw Error('사진을 읽을 수 없어요. 다른 이미지 파일을 골라주세요.'); }
  try {
    const ratio = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return encodeJpegCanvas(canvas, 90000);
  } finally { bitmap.close(); }
}

export function hasTeacherBackground(value){return typeof value==='string'&&/^\/api\/teacher-background\?id=[\w-]+&v=[\w-]+$/.test(value);}
