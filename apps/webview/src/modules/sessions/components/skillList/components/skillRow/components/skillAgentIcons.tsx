import type {AgentRowData} from "@/views/sessions/sessions.view.type.ts";

interface SkillAgentIconsProps {
  readonly agentRows: readonly AgentRowData[];
}

export const SkillAgentIcons = (props: SkillAgentIconsProps) => (
  <span className="ml-auto flex shrink-0 items-center gap-1">
    {props.agentRows.map((agentRow) => (
      <img
        alt={agentRow.agentListItem.name}
        className="size-3.5 shrink-0 opacity-60 transition-opacity duration-150 group-hover/row:opacity-100"
        key={agentRow.agentListItem.agentId}
        src={agentRow.iconUri}
        title={agentRow.agentListItem.name}
      />
    ))}
  </span>
);
