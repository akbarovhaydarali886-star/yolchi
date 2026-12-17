// 3D chipta vitrinasidan olingan kadrlar (public/images/{kind}.jpg): WebGL ishlamasa yoki sahna yuklanayotganda ko'rinadi.
const ALT = {
  bus: 'Avtobus chiptasi ustida turgan turistik avtobus',
  train: 'Poyezd chiptasi ustida relsda turgan tezyurar poyezd',
  plane: 'Bort chiptasi ustida uchib turgan yo‘lovchi samolyoti',
};

export default function TransportArt({ kind, className = '' }) {
  return <img className={`art art-photo ${className}`} src={`/images/${kind}.jpg`} alt={ALT[kind] ?? ''} loading="lazy" />;
}
