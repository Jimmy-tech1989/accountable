import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { api } from "../../api";
import { moneyRounded, money } from "../../lib/format";
import type { Stage } from "../../lib/stages";
import type { Deal } from "../../types";
import { DealForm } from "../deals/DealForm";
import { DEALS_KEY, useDeals } from "../deals/queries";
import { moveCard } from "./board";
import { PipelineBoard } from "./PipelineBoard";
import styles from "./PipelinePage.module.css";

const MOVE_KEY = ["move-deal"];

type Move = { id: number; stage: Stage; position: number; previous: Deal[] };

export function PipelinePage() {
  const queryClient = useQueryClient();
  const deals = useDeals();
  const [adding, setAdding] = useState<Stage | null>(null);

  // Counts this move too, until it has settled.
  const isLastMove = () => queryClient.isMutating({ mutationKey: MOVE_KEY }) === 1;

  const move = useMutation({
    mutationKey: MOVE_KEY,
    // One scope: moves save one at a time, in the order they were made.
    scope: { id: "move-deal" },
    mutationFn: ({ id, stage, position }: Move) => api.post<Deal[]>(`/deals/${id}/move`, { stage, position }),
    // The backend renumbers both columns and returns the board, which replaces the cache. While
    // another move waits, the cache already shows that one, so only the last answer is used.
    onSuccess: (saved) => {
      if (isLastMove()) queryClient.setQueryData(DEALS_KEY, saved);
    },
    onError: (_error, { previous }) => {
      queryClient.setQueryData(DEALS_KEY, previous);
      toast.error("Couldn't move the deal, so it's back where it was. Please try again.");
    },
    onSettled: (_saved, error) => {
      // After a failure the board is loaded again, since `previous` may hold an earlier move that failed too.
      const reloadBoard = error !== null && isLastMove();
      return queryClient.invalidateQueries({
        predicate: (q) => reloadBoard || !(q.queryKey[0] === "deals" && q.queryKey.length === 1),
      });
    },
  });

  function onMove(id: number, stage: Stage, position: number) {
    const previous = queryClient.getQueryData<Deal[]>(DEALS_KEY) ?? [];
    void queryClient.cancelQueries({ queryKey: DEALS_KEY, exact: true });
    // R31, R32: the card and every total change now, before the save finishes.
    queryClient.setQueryData(DEALS_KEY, moveCard(previous, id, stage, position));
    move.mutate({ id, stage, position, previous });
  }

  return (
    <>
      {deals.data ? (
        <PipelineBoard deals={deals.data} onMove={onMove} onAdd={setAdding}>
          {(open) => (
            <section className={styles.strip} aria-label="Open deals">
              <h1 className={styles.title}>Pipeline</h1>
              <Figure label="Open deals" value={String(open.count)} testId="open-count" />
              <Figure label="Open value, USD" value={money(open.valueCents)} testId="open-value" />
              <Figure label="Expected revenue, USD" value={moneyRounded(open.expectedCents)} testId="open-expected" />
              <button type="button" className={`btn ${styles.add}`} onClick={() => setAdding("new")}>
                <Plus size={16} aria-hidden /> Add deal
              </button>
            </section>
          )}
        </PipelineBoard>
      ) : (
        <p className="muted">{deals.isError ? "Couldn't load the pipeline." : "Loading the pipeline"}</p>
      )}
      <DealForm open={adding !== null} onOpenChange={(o) => !o && setAdding(null)} stage={adding ?? "new"} />
    </>
  );
}

function Figure({ label, value, testId }: { label: string; value: string; testId: string }) {
  return (
    <div className={styles.figure}>
      <span className={styles.label}>{label}</span>
      <span className={`num ${styles.value}`} data-testid={testId}>
        {value}
      </span>
    </div>
  );
}
