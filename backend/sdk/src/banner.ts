// Shared by the arena texture and the headless placement test.
export function nightBanner({ img, name }: { img: HTMLImageElement; name: string }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#251333';
  c.fillRect(0, 0, 1024, 256);
  c.strokeStyle = '#fff0cc';
  c.lineWidth = 18;
  c.strokeRect(0, 0, 1024, 256);
  c.drawImage(img, 16, 16, 224, 224);
  c.fillStyle = '#c5ff50';
  c.font = '72px "Lilita One",sans-serif';
  c.fillText('RIVALRY NIGHT', 252, 110, 730);
  c.fillStyle = '#fff0cc';
  c.font = 'bold 48px Nunito,sans-serif';
  c.fillText(name, 252, 188, 730);
  return canvas;
}
