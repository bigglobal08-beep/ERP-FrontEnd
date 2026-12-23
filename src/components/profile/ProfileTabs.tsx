import Link from "next/link";

const TABS = [
  { key: "account", label: "Mi cuenta", href: "/app/profile" },
  { key: "appearance", label: "Apariencia", href: "/app/profile/appearance" },
] as const;

/** Pestañas del perfil del usuario de empresa. */
export default function ProfileTabs({ current }: { current: (typeof TABS)[number]["key"] }) {
  return (
    <nav aria-label="Mi perfil" className="tabs tabs-border mb-4 overflow-x-auto">
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === current ? "page" : undefined}
          className={`tab whitespace-nowrap ${tab.key === current ? "tab-active" : ""}`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
