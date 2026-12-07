import Link from "next/link";
import Image from "next/image";

export default function SiteBrand() {
  return (
    <Link className="brand" href="/" aria-label="Wizzleby's Workbench, Advent of Code home">
      <span className="brand-mark" aria-hidden="true"><Image className="brand-workbench-image" src="/images/wizzleby-workbench-mark.png" alt="" width={128} height={128} priority /></span>
      <span className="brand-name">Wizzleby's Workbench<span className="brand-sub">Advent of Code</span></span>
    </Link>
  );
}
