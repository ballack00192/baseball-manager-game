import type { ReactNode } from "react";
import { useId, useState } from "react";

interface CollapsibleSectionProps {
  children: ReactNode;
  className?: string;
  defaultExpanded?: boolean;
  id: string;
  subtitle?: string;
  title: string;
}

const collapsedSectionsStorageKey = "team-overview-collapsed-sections";

export function CollapsibleSection({
  children,
  className,
  defaultExpanded = true,
  id,
  subtitle,
  title,
}: CollapsibleSectionProps) {
  const generatedId = useId();
  const bodyId = `collapsible-${id}-${generatedId}`;
  const [isExpanded, setIsExpanded] = useState(() => {
    const collapsedIds = readCollapsedSectionIds();
    return collapsedIds.includes(id) ? false : defaultExpanded;
  });

  const handleToggle = () => {
    setIsExpanded((currentValue) => {
      const nextValue = !currentValue;
      setSectionCollapsed(id, !nextValue);
      return nextValue;
    });
  };

  return (
    <section className={`section collapsible-section${className ? ` ${className}` : ""}`}>
      <div className="section-heading collapsible-section-heading">
        <div>
          <h2>{title}</h2>
          {subtitle ? <span>{subtitle}</span> : null}
        </div>
        <button
          aria-controls={bodyId}
          aria-expanded={isExpanded}
          aria-label={`${isExpanded ? "縮起" : "展開"}${title}`}
          className="collapse-toggle-button"
          onClick={handleToggle}
          type="button"
        >
          {isExpanded ? "▲" : "▼"}
        </button>
      </div>
      <div className="collapsible-section-body" hidden={!isExpanded} id={bodyId}>
        {children}
      </div>
    </section>
  );
}

function readCollapsedSectionIds(): string[] {
  if (typeof window === "undefined") {
    return [];
  }

  try {
    const rawValue = window.localStorage.getItem(collapsedSectionsStorageKey);
    const parsedValue: unknown = rawValue ? JSON.parse(rawValue) : [];
    return Array.isArray(parsedValue)
      ? parsedValue.filter((value): value is string => typeof value === "string")
      : [];
  } catch {
    return [];
  }
}

function setSectionCollapsed(id: string, isCollapsed: boolean) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    const collapsedIds = new Set(readCollapsedSectionIds());

    if (isCollapsed) {
      collapsedIds.add(id);
    } else {
      collapsedIds.delete(id);
    }

    window.localStorage.setItem(collapsedSectionsStorageKey, JSON.stringify([...collapsedIds]));
  } catch {
    // localStorage is a UI preference only; ignore unavailable storage.
  }
}
