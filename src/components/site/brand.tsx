const officialLogo = "/images/barbearia/IMG_3863.png";

export default function Brand({
  small = false,
  logoUrl = officialLogo,
}: {
  small?: boolean;
  logoUrl?: string;
}) {
  const official = ["/images/imperial-j-crest.png", officialLogo].includes(
    logoUrl,
  );
  return (
    <a
      href="/"
      className={`brand brand-with-image ${official ? "brand-official" : ""} ${small ? "brand-small" : ""}`}
      aria-label="Imperial Barber — início"
    >
      <span className="brand-logo-frame">
        <img
          src={
            official ? officialLogo : logoUrl || "/images/imperial-symbol.svg"
          }
          alt="Imperial Barber"
          width={1254}
          height={1254}
        />
      </span>
    </a>
  );
}
