import { NavLink } from 'react-router-dom';

export type SegmentedTab = { label: string; to: string };

export function SegmentedTabs({ tabs, label }: { tabs: SegmentedTab[]; label: string }) {
  return (
    <nav aria-label={label} className="flex w-full rounded-card bg-track p-[5px]">
      {tabs.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end
          className={({ isActive }) => 'flex flex-1 justify-center rounded-[26px] p-2.5 text-base font-bold leading-normal '
            + 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand '
            + (isActive ? 'bg-ink text-white' : 'text-muted hover:text-ink')}
        >
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
}
