"use client";

import { List, Maximize, Minus, Plus, Search } from "lucide-react";
import type { LibraryItem } from "@/shared/types/domain";
import { Studio } from "@/shared/ui/studio/Studio";
import s from "../board.module.css";
import { BOARD_CARD_HEIGHT, BOARD_CARD_WIDTH } from "../model/boardConstants";
import { expandSelection, isBoardFrame } from "../viewmodel/boardPresentation";
import { useLibraryBoardViewModel } from "../viewmodel/useLibraryBoardViewModel";
import { BoardAiPanel } from "./BoardAiPanel";
import { BoardCardItem } from "./BoardCardItem";
import { BoardActions, BoardControls, MiniMap } from "./BoardControls";
import { BoardFrame } from "./BoardFrame";
import { BoardMapGroup, MapConnectBar } from "./BoardMap";
import { MarkEditor } from "./BoardMarks";
import { BoardHudOverlays, BoardWorldOverlays } from "./BoardOverlays";
import { DrawOptionsBar } from "./BoardSketch";
import { BoardTemplatesModal } from "./BoardTemplatesModal";
import { BoardTimer } from "./BoardTimer";
import { BoardToolRail } from "./BoardToolRail";

type Props = {
  documentItem: LibraryItem;
  items: LibraryItem[];
  read: (id: string) => void;
  open: (id: string) => void;
  pageId: string;
  closePage: () => void;
  options: (id: string) => void;
  add: () => void;
  catalog: () => void;
};

export function LibraryBoard({
  documentItem,
  items,
  open,
  pageId,
  closePage,
  options,
  read,
  add,
  catalog,
}: Props) {
  const vm = useLibraryBoardViewModel({ documentItem, items, pageId, read, open });

  return (
    <div className={s.desk} data-present={vm.presenting}>
      <div className={s.boardRow}>
        <div className={s.workspace} data-page-open={!!vm.page}>
          <div className={s.board} data-presenting={vm.presenting} ref={vm.root}>
            <h1 className="sr-only">Quadro de {documentItem.title}</h1>
            <div
              className={s.viewport}
              role="region"
              aria-label={"Quadro de " + documentItem.title}
              data-tool={vm.presenting ? "pan" : vm.tool}
              data-grid={vm.gridMode}
              data-smooth={vm.smooth}
              onContextMenu={vm.handleContextMenu}
              onClick={vm.placeSelectionByClick}
              onPointerDown={vm.startPointer}
              onPointerMove={vm.slidePointer}
              onPointerUp={vm.releasePointer}
              onPointerCancel={vm.releasePointer}
              onLostPointerCapture={(e) => {
                if (e.target === e.currentTarget) vm.releasePointer(e);
              }}
              onWheel={(e) => {
                if (!e.currentTarget.contains(e.target as Node)) return;
                if ((e.target as Element).closest("textarea") && !e.ctrlKey) return;
                vm.setSmooth(false);
                if (vm.focused && !e.ctrlKey && !e.metaKey) {
                  vm.move({ ...vm.view, y: vm.view.y - e.deltaY });
                  return;
                }
                const rect = e.currentTarget.getBoundingClientRect();
                vm.zoom(
                  Math.exp(-e.deltaY * 0.0015),
                  e.clientX - rect.left,
                  e.clientY - rect.top,
                  false,
                );
              }}
              style={{
                backgroundPosition: `${vm.view.x}px ${vm.view.y}px`,
                backgroundSize: `${vm.stepPx}px ${vm.stepPx}px`,
              }}
            >
              <div
                className={s.world}
                data-smooth={vm.smooth}
                style={{
                  transform: `translate(${vm.view.x}px,${vm.view.y}px) scale(${vm.view.zoom})`,
                }}
              >
                {vm.frameItems.map((item) => {
                  const p = vm.cardPoint(item.id)!;
                  const dims = vm.sizes.get(item.id)!;
                  return (
                    <BoardFrame
                      key={item.id}
                      item={item}
                      point={p}
                      width={dims.w}
                      height={dims.h}
                      memberCount={vm.frameMemberCounts.get(item.id) ?? 0}
                      tool={vm.itemTool}
                      selected={
                        vm.source === item.id ||
                        vm.selectedSet.has(item.id) ||
                        Boolean(vm.movingItems?.has(item.id))
                      }
                      onSelect={(additive) => vm.selectItem(item.id, additive)}
                      onActivateLink={() => vm.activate(item)}
                      onRename={(title) => vm.updateLibraryItem(item.id, { title })}
                      onResize={(nextSize) => {
                        vm.move(vm.view);
                        vm.updateLibraryItem(item.id, {
                          layout: { ...item.layout, frame: nextSize },
                        });
                      }}
                      onMoveKey={(dx, dy) => {
                        vm.move(vm.view);
                        const members = expandSelection(vm.boardObjects, [item.id], true).filter(
                          (m) => !m.item.layout?.locked,
                        );
                        for (const member of members) {
                          vm.updateLibraryItem(member.item.id, {
                            position: { x: member.origin.x + dx, y: member.origin.y + dy },
                          });
                        }
                      }}
                      onOptions={() => options(item.id)}
                    />
                  );
                })}

                <svg className={s.paths} width="1" height="1" aria-hidden="true">
                  {vm.state.links?.map(({ from, to }) => {
                    if (!from.startsWith("lib:") || !to.startsWith("lib:")) return null;
                    const a = vm.linkAnchor(from.slice(4));
                    const b = vm.linkAnchor(to.slice(4));
                    if (!a || !b) return null;
                    const mid = (a.x + b.x) / 2;
                    return (
                      <path
                        data-link=""
                        key={from + to}
                        d={`M${a.x} ${a.y} C${mid} ${a.y},${mid} ${b.y},${b.x} ${b.y}`}
                      />
                    );
                  })}
                </svg>

                {vm.mapItems.map((mapItem) => (
                  <BoardMapGroup
                    key={mapItem.id}
                    item={mapItem}
                    origin={vm.mapOrigin(mapItem.id)}
                    isMain={mapItem.id === documentItem.id}
                    tool={vm.itemTool}
                    linkSelected={
                      vm.source === mapItem.id ||
                      vm.selectedSet.has(mapItem.id) ||
                      Boolean(vm.movingItems?.has(mapItem.id))
                    }
                    onSelectMap={(additive) => vm.selectItem(mapItem.id, additive)}
                    selectedNodeId={
                      vm.selectedNode?.itemId === mapItem.id ? vm.selectedNode.nodeId : ""
                    }
                    movingNode={
                      vm.movingNode?.itemId === mapItem.id ? vm.movingNode : undefined
                    }
                    onSelectNode={(nodeId) => {
                      vm.setSelectedIds([]);
                      vm.setSelectedNode({ itemId: mapItem.id, nodeId });
                    }}
                    onActivateLink={() => vm.activate(mapItem)}
                    onRename={(title) => vm.updateLibraryItem(mapItem.id, { title })}
                    onChange={(studio) => {
                      if (studio.cards !== mapItem.studio.cards) vm.move(undefined);
                      vm.saveDiagram(mapItem.id, studio);
                    }}
                    canUndo={!!vm.historyRef.current.get(mapItem.id)?.undo.length}
                    canRedo={!!vm.historyRef.current.get(mapItem.id)?.redo.length}
                    onHistory={(action) => vm.saveDiagram(mapItem.id, mapItem.studio, action)}
                    onAlign={() => {
                      vm.saveDiagram(mapItem.id, {
                        ...mapItem.studio,
                        nodes: mapItem.studio.nodes.map((n, i) => ({
                          ...n,
                          x: mapItem.studio.nodes[0].x + i * 310,
                          y: mapItem.studio.nodes[0].y,
                        })),
                      });
                      vm.move(undefined);
                    }}
                    onAddConcept={() => vm.addMapConcept(mapItem)}
                    onAddChild={(parentId) => vm.addMapChild(mapItem, parentId)}
                    onAddSibling={(nodeId) => vm.addMapSibling(mapItem, nodeId)}
                    onOptions={() => options(mapItem.id)}
                    onMoveNodeKey={(nodeId, dx, dy, body) => {
                      if (mapItem.layout?.locked) return;
                      vm.move(vm.view);
                      vm.saveDiagram(mapItem.id, {
                        ...mapItem.studio,
                        nodes: mapItem.studio.nodes.map((n) => {
                          if (n.id !== nodeId) return n;
                          const origin = body ? (n.bodyOffset ?? { x: 0, y: 0 }) : n;
                          return {
                            ...n,
                            ...(body
                              ? { bodyOffset: { x: origin.x + dx, y: origin.y + dy } }
                              : { x: origin.x + dx, y: origin.y + dy }),
                          };
                        }),
                      });
                    }}
                  />
                ))}

                {vm.cardItems.map((item) => {
                  const p = vm.cardPoint(item.id)!;
                  const dims = vm.sizes.get(item.id)!;
                  const isSelected =
                    vm.source === item.id ||
                    vm.selectedSet.has(item.id) ||
                    Boolean(vm.movingItems?.has(item.id));
                  return (
                    <BoardCardItem
                      key={item.id}
                      item={item}
                      point={p}
                      dims={dims}
                      documentId={documentItem.id}
                      isSelected={isSelected}
                      isActiveSheet={vm.activeSheet?.id === item.id}
                      multipleRegularItems={vm.regularItems.length > 1}
                      tool={vm.tool}
                      itemTool={vm.itemTool}
                      presenting={vm.presenting}
                      searching={vm.searching}
                      view={vm.view}
                      size={vm.size}
                      side={vm.side}
                      footer={vm.footer}
                      rootRef={vm.root}
                      onSelectItem={vm.selectItem}
                      onActivate={vm.activate}
                      onRead={read}
                      onOptions={options}
                      onMeasure={vm.measure}
                      onFocusSheet={vm.focus}
                      onMoveView={vm.move}
                      onSelectSheet={vm.selectSheet}
                      onUpdateItem={vm.updateLibraryItem}
                      onCreateConvertedNotes={(sourcePoint, sourceDims, entries) => {
                        const baseX = Math.round(sourcePoint.x + sourceDims.w + 36);
                        const created = entries.map((entry, idx) =>
                          vm.addLibraryItem({
                            title: entry.title || "Sem título",
                            content: entry.content,
                            sticky: true,
                            type: "Documento",
                            subtitle: "Nota do quadro",
                            boardId: documentItem.id,
                            mark: { kind: "nota", tone: "work" },
                            position: {
                              x: baseX + (idx % 3) * 210,
                              y: Math.round(sourcePoint.y + Math.floor(idx / 3) * 210),
                            },
                          }),
                        );
                        if (created.length) vm.setSelectedIds(created);
                        vm.move(vm.view);
                      }}
                      onFrameCard={(pt) =>
                        vm.frameBoxes(
                          [{ x: pt.x, y: pt.y, w: BOARD_CARD_WIDTH, h: BOARD_CARD_HEIGHT }],
                          vm.size,
                          true,
                        )
                      }
                    />
                  );
                })}

                <BoardWorldOverlays
                  guides={vm.guides}
                  marqueeBox={vm.marqueeBox}
                  activeStroke={vm.activeStroke}
                  drawTone={vm.drawTone}
                  drawWidth={vm.drawWidth}
                  tool={vm.tool}
                  presenting={vm.presenting}
                  voting={vm.voting}
                  boardObjects={vm.boardObjects}
                  onAdjustVote={vm.adjustVote}
                />
              </div>
            </div>

            {!vm.presenting && (
              <div className={s.top}>
                <label className={s.search}>
                  <Search size={16} />
                  <input
                    type="search"
                    placeholder="Buscar…"
                    aria-label="Buscar no quadro"
                    value={vm.query}
                    onChange={(e) => {
                      vm.setSelectedNode(null);
                      vm.setSelectedIds([]);
                      vm.search(e.target.value);
                      vm.move(undefined);
                      vm.connect("");
                    }}
                  />
                </label>

                <BoardControls
                  layout={vm.boardLayout}
                  patch={vm.patchBoardLayout}
                  run={vm.runCommand}
                  history={vm.boardHistory}
                  settings={vm.settingsOpen}
                  toggle={() => {
                    vm.setContextMenu(null);
                    vm.setSettingsOpen((v) => !v);
                  }}
                  searching={vm.searching}
                  timerOpen={vm.timerOpen}
                  onToggleTimer={() => vm.setTimerOpen((v) => !v)}
                  voting={vm.voting}
                  onToggleVoting={() => vm.setVoting((v) => !v)}
                  moveByClick={vm.moveByClick}
                  canMoveByClick={vm.selectedObjects.some(
                    (o) => o.item.id !== documentItem.id && !o.item.layout?.locked,
                  )}
                  onToggleMoveByClick={() => vm.setMoveByClick((v) => !v)}
                />

                <BoardToolRail
                  tool={vm.tool}
                  aiOpen={vm.aiOpen}
                  hasSelection={vm.selectedObjects.length > 0}
                  hasStickySelection={vm.selectedObjects.some(
                    (o) => o.item.sticky && !isBoardFrame(o.item),
                  )}
                  onChooseTool={vm.choose}
                  onCreateFrame={() => vm.createFrame(vm.selectedObjects.length > 0)}
                  onCreateText={() =>
                    vm.write({ id: "", title: "", mark: { kind: "texto", tone: "done" } })
                  }
                  onCreateShape={() =>
                    vm.write({ id: "", title: "", mark: { kind: "retângulo", tone: "work" } })
                  }
                  onCreateNote={() => vm.write({ id: "", title: "", content: "" })}
                  onCreateSheet={vm.createSheet}
                  onCreatePage={vm.createPage}
                  onCreateMap={vm.createMap}
                  onCreateMermaid={vm.createMermaid}
                  onCreateTable={vm.createTableFromSelection}
                  onCreateKanban={vm.createKanbanFromSelection}
                  onCreateTimeline={vm.createTimeline}
                  onOpenTemplates={() => vm.setTemplatesOpen(true)}
                  onAttachMaterial={add}
                  onToggleAi={() => vm.setAiOpen((v) => !v)}
                  onClearNode={() => vm.setSelectedNode(null)}
                />

                <button type="button" className={s.catalog} onClick={catalog}>
                  <List size={17} /> Catálogo
                </button>
              </div>
            )}

            <BoardHudOverlays
              presenting={vm.presenting}
              orderedFrameSlides={vm.orderedFrameSlides}
              slideIndex={vm.slideIndex}
              currentSlideTitle={vm.currentSlide?.item.title}
              documentTitle={documentItem.title}
              onFocusSlide={vm.focusSlide}
              onExitPresent={() => {
                vm.setPresenting(false);
                vm.move(undefined);
              }}
              hasVisible={vm.visible.length > 0}
              onClearSearch={() => vm.search("")}
              tool={vm.tool}
              source={vm.source}
              onCancelTool={() => vm.choose("select")}
              voting={vm.voting}
              visible={vm.visible}
              onHighlightTopVoted={vm.highlightTopVoted}
              onClearAllVotes={vm.clearAllVotes}
              onCloseVoting={() => vm.setVoting(false)}
            />

            {!vm.presenting && vm.timerOpen && (
              <BoardTimer onClose={() => vm.setTimerOpen(false)} />
            )}

            {!vm.presenting && vm.aiOpen && (
              <BoardAiPanel
                boardTitle={documentItem.title}
                selectedItems={vm.selectedObjects.map((o) => o.item)}
                onApply={vm.applyAiResult}
                onClose={() => vm.setAiOpen(false)}
              />
            )}

            {!vm.presenting && vm.contextMenu && (
              <BoardActions
                selected={vm.selectedObjects}
                rootId={documentItem.id}
                run={vm.runCommand}
                menu={vm.contextMenu}
                close={() => vm.setContextMenu(null)}
                searching={vm.searching}
              />
            )}

            {!vm.presenting && vm.miniOpen && vm.boardObjects.length > 0 && (
              <MiniMap
                objects={vm.boardObjects}
                selected={[...vm.selectedSet]}
                size={vm.size}
                view={vm.view}
                center={(pt) => {
                  vm.setSmooth(true);
                  vm.move({
                    x: vm.size.x / 2 - pt.x * vm.view.zoom,
                    y: vm.size.y / 2 - pt.y * vm.view.zoom,
                    zoom: vm.view.zoom,
                  });
                }}
              />
            )}

            {!vm.presenting && (
              <div className={s.bottom}>
                {vm.activeMap && vm.activeConcept && vm.tool === "select" ? (
                  <MapConnectBar
                    key={vm.activeMap.id + ":" + vm.activeConcept.id}
                    item={vm.activeMap}
                    node={vm.activeConcept}
                    onChange={(studio) => {
                      vm.move(vm.view);
                      vm.saveDiagram(vm.activeMap!.id, studio);
                    }}
                    onClose={() => vm.setSelectedNode(null)}
                  />
                ) : vm.isDrawing ? (
                  <DrawOptionsBar
                    tool={vm.tool as "pen" | "highlighter"}
                    tone={vm.drawTone}
                    strokeWidth={vm.drawWidth}
                    onToolChange={(next) => vm.choose(next)}
                    onToneChange={vm.setDrawTone}
                    onWidthChange={vm.setDrawWidth}
                    onClose={() => vm.choose("select")}
                  />
                ) : vm.selectedObjects.length > 0 && vm.tool === "select" ? (
                  <BoardActions
                    selected={vm.selectedObjects}
                    rootId={documentItem.id}
                    run={vm.runCommand}
                    close={() => vm.setSelectedIds([])}
                    searching={vm.searching}
                  />
                ) : (
                  <span>
                    {vm.visible.length === 1 ? "1 item" : vm.visible.length + " itens"}
                  </span>
                )}

                <div className={s.bar}>
                  <button
                    type="button"
                    title="Enquadrar tudo"
                    aria-label="Enquadrar tudo"
                    onClick={() => {
                      vm.setSmooth(true);
                      vm.move(vm.frameBoxes(vm.allBoxes, vm.size, true));
                    }}
                  >
                    <Maximize />
                  </button>
                  <i />
                  <button
                    type="button"
                    aria-label="Diminuir zoom"
                    onClick={() => vm.zoom(0.8, vm.size.x / 2, vm.size.y / 2, true)}
                  >
                    <Minus />
                  </button>
                  <button
                    type="button"
                    title="Restaurar visualização"
                    onClick={() => {
                      vm.setSmooth(true);
                      vm.move(undefined);
                    }}
                  >
                    {Math.round(vm.view.zoom * 100)}%
                  </button>
                  <button
                    type="button"
                    aria-label="Aumentar zoom"
                    onClick={() => vm.zoom(1.25, vm.size.x / 2, vm.size.y / 2, true)}
                  >
                    <Plus />
                  </button>
                </div>
              </div>
            )}

            {vm.note && (
              <MarkEditor
                draft={vm.note}
                change={vm.write}
                close={() => vm.write(undefined)}
                save={vm.saveMarkDraft}
              />
            )}

            <BoardTemplatesModal
              open={vm.templatesOpen}
              onClose={() => vm.setTemplatesOpen(false)}
              onApply={vm.applyTemplate}
            />
          </div>
          {vm.page?.studio?.kind === "page" && (
            <section className={s.pagePanel} aria-label="Página do quadro">
              <Studio
                key={vm.page.id}
                item={{ ...vm.page, studio: vm.page.studio }}
                onClose={closePage}
              />
            </section>
          )}
        </div>
        <div className={s.editorSide} ref={vm.setSide} />
      </div>
      <div className={s.editorFooter} ref={vm.setFooter} />
    </div>
  );
}
