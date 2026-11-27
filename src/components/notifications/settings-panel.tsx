"use client";

import { useId } from "react";
import { Panel, PanelHeader } from "@/components/ui/panel";
import { categories, kindMeta, type Category, type NotificationKind } from "./kinds";

function Switch({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description: string;
}) {
  const labelId = useId();
  const descriptionId = useId();
  return (
    <li className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <p id={labelId} className="text-sm font-medium">
          {label}
        </p>
        <p id={descriptionId} className="text-xs text-muted">
          {description}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        aria-describedby={descriptionId}
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 inline-flex h-6 w-10 shrink-0 items-center rounded-full border-2 transition-colors ${
          checked ? "border-accent bg-accent" : "border-muted bg-surface"
        }`}
      >
        <span
          aria-hidden
          className={`ml-0.5 size-4 rounded-full transition-transform ${
            checked ? "translate-x-4 bg-on-accent" : "translate-x-0 bg-muted"
          }`}
        />
      </button>
    </li>
  );
}

interface SettingsPanelProps {
  enabled: Record<Category, boolean>;
  onToggle: (category: Category, next: boolean) => void;
  mutedKinds: NotificationKind[];
  onUnmuteKind: (kind: NotificationKind) => void;
}

export function SettingsPanel({ enabled, onToggle, mutedKinds, onUnmuteKind }: SettingsPanelProps) {
  return (
    <Panel as="aside" aria-labelledby="notification-settings" className="lg:sticky lg:top-[4.75rem]">
      <PanelHeader title={<span id="notification-settings">Ustawienia powiadomień</span>} />
      <p className="px-4 text-[13px] text-muted">
        Wyłączone kategorie znikają z listy od razu. Możesz je włączyć w każdej chwili.
      </p>
      <ul className="divide-y divide-line px-4 pb-2">
        {categories.map((category) => (
          <Switch
            key={category.id}
            label={category.label}
            description={category.description}
            checked={enabled[category.id]}
            onChange={(next) => onToggle(category.id, next)}
          />
        ))}
      </ul>
      {mutedKinds.length > 0 && (
        <div className="border-t border-line px-4 py-3">
          <p className="text-sm font-medium">Wyciszone z listy</p>
          <ul className="mt-2 flex flex-col gap-2">
            {mutedKinds.map((kind) => (
              <li key={kind} className="flex items-center justify-between gap-3 text-[13px]">
                <span className="text-muted">Powiadomienia: {kindMeta[kind].label}</span>
                <button
                  type="button"
                  onClick={() => onUnmuteKind(kind)}
                  className="shrink-0 rounded-full px-2 py-1 font-medium text-accent-text hover:bg-surface-2"
                >
                  Włącz ponownie
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}
