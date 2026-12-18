import {
  closestCorners,
  pointerWithin,
  type Collision,
  type CollisionDetection,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { STAGES, type Stage } from "../../lib/stages";
import type { Deal } from "../../types";
import {
  applyColumns,
  columnTotals,
  findColumn,
  moveInColumns,
  openTotals,
  toColumns,
  type Columns,
  type Totals,
} from "./board";
import { CardBody } from "./Card";
import { Column } from "./Column";
import styles from "./PipelineBoard.module.css";

const isStage = (id: UniqueIdentifier): id is Stage => STAGES.includes(id as Stage);

/** The card in a column that's nearest to the pointer, up or down; undefined when the column is empty. */
function nearestCard(args: Parameters<CollisionDetection>[0], stage: UniqueIdentifier): Collision[] | undefined {
  const y = args.pointerCoordinates?.y ?? 0;
  const cards = args.droppableContainers.flatMap((container) => {
    const rect = args.droppableRects.get(container.id);
    if (!rect || container.data.current?.sortable?.containerId !== stage) return [];
    return [
      { id: container.id, data: { droppableContainer: container, value: Math.max(rect.top - y, y - rect.bottom, 0) } },
    ];
  });
  if (cards.length === 0) return undefined;
  return cards.sort((a, b) => a.data.value - b.data.value).slice(0, 1);
}

/**
 * The card under the pointer wins, so a card lands where it's dropped even when cards differ in
 * height. Elsewhere in a column (below the last card, over the header, between cards) the card
 * nearest in height to the pointer wins, or the column itself when it's empty. Away from the
 * pointer (the keyboard), the nearest corners decide.
 */
const collision: CollisionDetection = (args) => {
  const under = pointerWithin(args);
  const cards = under.filter((c) => !isStage(c.id));
  if (cards.length > 0) return cards;
  if (under.length > 0) return nearestCard(args, under[0].id) ?? under;
  return closestCorners(args);
};

type Props = {
  deals: Deal[];
  onMove: (id: number, stage: Stage, position: number) => void;
  onAdd: (stage: Stage) => void;
  /** The board's open totals, which follow a card while it's being dragged. */
  children: (open: Totals) => ReactNode;
};

/**
 * Six columns sorted with dnd-kit (R31, R34). While a card is dragged the board keeps its own
 * column order, so the card and every total move at once; on drop it hands the move to the page,
 * which updates the Query cache before saving.
 */
export function PipelineBoard({ deals, onMove, onAdd, children }: Props) {
  const [dragColumns, setDragColumns] = useState<Columns | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const navigate = useNavigate();
  // The mouse-up that ends a drag also fires a click on the card; that click shouldn't open the deal.
  const lastDragEnd = useRef(0);
  const columns = useMemo(() => dragColumns ?? toColumns(deals), [dragColumns, deals]);
  const shown = useMemo(() => applyColumns(deals, columns), [deals, columns]);
  const byId = useMemo(() => new Map(shown.map((d) => [d.id, d])), [shown]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function target(cols: Columns, overId: UniqueIdentifier): Stage | undefined {
    return isStage(overId) ? overId : findColumn(cols, Number(overId));
  }

  function onDragStart({ active }: DragStartEvent) {
    setActiveId(Number(active.id));
    setDragColumns(toColumns(deals));
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over || !dragColumns) return;
    const id = Number(active.id);
    const from = findColumn(dragColumns, id);
    const to = target(dragColumns, over.id);
    if (!from || !to || from === to) return;
    // Entering another column: go where the pointer is, or to the end when over the column itself.
    let index = dragColumns[to].length;
    if (!isStage(over.id)) {
      index = dragColumns[to].indexOf(Number(over.id));
      const activeRect = active.rect.current.translated;
      if (activeRect && activeRect.top > over.rect.top + over.rect.height / 2) index += 1;
    }
    setDragColumns(moveInColumns(dragColumns, id, to, index));
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const id = Number(active.id);
    const cols = dragColumns ?? toColumns(deals);
    const to = over ? target(cols, over.id) : undefined;
    if (to) {
      const index = over && !isStage(over.id) ? cols[to].indexOf(Number(over.id)) : cols[to].indexOf(id);
      const final = moveInColumns(cols, id, to, index < 0 ? cols[to].length : index);
      const original = deals.find((d) => d.id === id);
      const position = final[to].indexOf(id);
      if (original && (original.stage !== to || original.position !== position)) onMove(id, to, position);
    }
    setDragColumns(null);
    setActiveId(null);
    lastDragEnd.current = Date.now();
  }

  function onOpen(id: number) {
    if (Date.now() - lastDragEnd.current > 300) navigate(`/deals/${id}`);
  }

  function onDragCancel() {
    setDragColumns(null);
    setActiveId(null);
  }

  const active = activeId !== null ? byId.get(activeId) : undefined;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collision}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={onDragCancel}
    >
      {children(openTotals(shown))}
      <div className={styles.board}>
        {STAGES.map((stage) => (
          <Column
            key={stage}
            stage={stage}
            deals={columns[stage].map((id) => byId.get(id)!).filter(Boolean)}
            totals={columnTotals(shown, stage)}
            onAdd={onAdd}
            onOpen={onOpen}
          />
        ))}
      </div>
      <DragOverlay>{active ? <CardBody deal={active} lifted /> : null}</DragOverlay>
    </DndContext>
  );
}
