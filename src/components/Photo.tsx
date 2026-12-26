import Image from "next/image";

/** Twice the size on the page, for sharp screens. */
export const cropPhoto = (src: string, width: number, height: number) =>
  src.startsWith("https://images.unsplash.com/") ? `${src.split("?")[0]}?w=${width * 2}&h=${height * 2}&fit=crop&q=70&auto=format` : src;

type PhotoProps = { src: string; alt?: string; width: number; height: number; className?: string; isFirst?: boolean };

/** A photo cropped to its place. Unsplash cuts it to size; a tenant's own photo is cut by the browser. */
export function Photo({ src, alt = "", width, height, className = "", isFirst }: PhotoProps) {
  return <Image className={`cover ${className}`} src={cropPhoto(src, width, height)} alt={alt} width={width} height={height} unoptimized priority={isFirst} />;
}
