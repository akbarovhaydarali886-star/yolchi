// Windows bayroq emoji'larini ko'rsatmaydi, shuning uchun rasm ishlatamiz.
export default function Flag({ code, country }) {
  if (!code || code === 'UZ') return null;
  return (
    <img
      className="flag"
      src={`https://flagcdn.com/w40/${code.toLowerCase()}.png`}
      width="20"
      height="14"
      alt={country ?? code}
      title={country}
      loading="lazy"
    />
  );
}
