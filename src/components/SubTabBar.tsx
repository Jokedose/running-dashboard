import type { ComponentType } from "react";

export type SubTabOption<T extends string = string> = {
  key: T;
  label: string;
  href: string;
  icon?: ComponentType<{ size?: number }>;
};

/** Segmented pill bar for navigating sub-views inside a consolidated hub destination. */
export function SubTabBar<T extends string>({
  tabs,
  activeTab,
  ariaLabel,
}: {
  tabs: readonly SubTabOption<T>[];
  activeTab: T;
  ariaLabel: string;
}) {
  return (
    <div className="subtab-bar" role="tablist" aria-label={ariaLabel}>
      {tabs.map((tab) => {
        const isActive = tab.key === activeTab;
        const Icon = tab.icon;
        return (
          <a
            key={tab.key}
            href={tab.href}
            className={`subtab-item${isActive ? " active" : ""}`}
            role="tab"
            aria-selected={isActive}
          >
            {Icon && <Icon size={15} />}
            <span>{tab.label}</span>
          </a>
        );
      })}
    </div>
  );
}
