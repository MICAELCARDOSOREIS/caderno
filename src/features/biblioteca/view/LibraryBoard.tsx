"use client";

import { useState } from "react";
import { blockLabels,isBlockKind } from "@/shared/lib/workspace-block";
import { BoardWorkbench } from "./BoardWorkbench";
import { List, Maximize, Minus, Plus, Search, Trash2, X } from "lucide-react";
import type { LibraryItem } from "@/shared/types/domain";
import { Studio } from "@/shared/ui/studio/Studio";
import s from "./boardStyles";
import { BOARD_CARD_HEIGHT, BOARD_CARD_WIDTH } from "../model/boardConstants";
import type { BoardCommand } from "../model/libraryTypes";
import { computeLinkGeometry, expandSelection, isBoardFrame } from "../viewmodel/boardPresentation";
import { useLibraryBoardViewModel } from "../viewmodel/useLibraryBoardViewModel";
import { downloadMarkdownFile, exportBoardToPng } from "./boardExport";
import { BoardCommandPalette } from "./BoardCommandPalette";
import { ObjectLayer, ResizeControls } from "./BoardTransform";
import { BoardAiPanel } from "./BoardAiPanel";
import { BoardCardItem } from "./BoardCardItem";
import { BoardActions, BoardControls, MiniMap } from "./BoardControls";
import { BoardFrame } from "./BoardFrame";
import { BoardMapGroup, MapConnectBar } from "./BoardMap";
import { MarkTools } from "./ShapePicker";
import { MarkEditor } from "./BoardMarks";
import { BoardHudOverlays, BoardWorldOverlays } from "./BoardOverlays";
import { DrawOptionsBar } from "./BoardSketch";
import { BoardTemplatesModal } from "./BoardTemplatesModal";
import { BoardTimer } from "./BoardTimer";
import { BoardModes } from "./BoardModes";
import { BoardToolRail } from "./BoardToolRail";

type Props = {
  documentItem: LibraryItem;
  items: LibraryItem[];
  read: (id: string) => void;
  open: (id: string) => void;
  pageId: string;
  closePage: () => void;
  options: (id: string) => void;
  add: (file?:File) => void;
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

  const [more,toggleMore]=useState(false);
  const kind = isBlockKind(vm.mode)?vm.mode:null;
  const selected = vm.selectedObjects.length === 1 ? vm.selectedObjects[0].item : undefined;
  const selectedLinkMeta = vm.selectedLink
    ? vm.boardLayout.linkMeta?.[vm.selectedLink.key]
    : undefined;

  function handleCommand(action: BoardCommand) {
    if (action === "export-md" || action === "export-png") {
      const singleFrame =
        vm.selectedObjects.length === 1 && isBoardFrame(vm.selectedObjects[0].item)
          ? vm.selectedObjects[0].item.id
          : undefined;
      if (action === "export-md") {
        const md = vm.exportMarkdown(singleFrame);
        downloadMarkdownFile(
          `${documentItem.title || "quadro"}${singleFrame ? "-moldura" : ""}`,
          md,
        );
      } else {
        exportBoardToPng(documentItem.title || "Quadro", vm.boardObjects, singleFrame);
      }
      vm.setContextMenu(null);
      return;
    }
    vm.runCommand(action);
  }
  return (
    <div className={s.desk} data-present={vm.presenting}>
      <div className={s.boardRow}>
        <div className={s.workspace} data-page-open={!!vm.page}>
          <div className={s.board} data-presenting={vm.presenting} ref={vm.root}
            onDragOver={e=>{if(e.dataTransfer.types.includes("Files"))e.preventDefault();}}
            onDrop={e=>{
              if(!e.dataTransfer.files.length)return;
              e.preventDefault();
              vm.changeMode("documents");
              add(e.dataTransfer.files[0]);
            }}>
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
                if ((e.target as Element).closest("textarea,fieldset[data-editor]") && !e.ctrlKey) return;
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
                      progress={vm.frameProgress.get(item.id)}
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

                <svg className={s.paths} width="1" height="1">
                  <defs>
                    <marker
                      id="board-link-arrow"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="6"
                      markerHeight="6"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="currentColor" />
                    </marker>
                  </defs>
                  {vm.state.links?.map(({ from, to }) => {
                    if (!from.startsWith("lib:") || !to.startsWith("lib:")) return null;
                    const boxA = vm.linkBox(from.slice(4));
                    const boxB = vm.linkBox(to.slice(4));
                    if (!boxA || !boxB) return null;
                    const { path, midX, midY } = computeLinkGeometry(boxA, boxB);
                    const key = `${from}->${to}`;
                    const meta = vm.boardLayout.linkMeta?.[key];
                    const selectedLink = vm.selectedLink?.key === key;
                    const selectLink = (e: React.MouseEvent) => {
                      if (vm.tool !== "select" || vm.presenting) return;
                      e.stopPropagation();
                      vm.setSelectedIds([]);
                      vm.setSelectedNode(null);
                      vm.setSelectedLink({ key, from, to });
                    };
                    return (
                      <g key={key} data-link-group="" data-selected={selectedLink}>
                        <path
                          data-link=""
                          d={path}
                          strokeDasharray={meta?.style === "solid" ? "none" : undefined}
                          markerEnd={meta?.arrow ? "url(#board-link-arrow)" : undefined}
                          onClick={selectLink}
                        />
                        {meta?.label && (
                          <text
                            x={midX}
                            y={midY - 8}
                            textAnchor="middle"
                            className={s.linkLabel}
                            onClick={selectLink}
                          >
                            {meta.label}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>

                {vm.mapItems.map((mapItem) => (
                  <ObjectLayer key={mapItem.id} object={vm.objectById.get(mapItem.id)!} point={vm.mapOrigin(mapItem.id)}>
                  <BoardMapGroup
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
                  </ObjectLayer>
                ))}

                {vm.cardItems.map((item) => {
                  const p = vm.cardPoint(item.id)!;
                  const dims = vm.naturalSizes.get(item.id)!;
                  const isSelected =
                    vm.source === item.id ||
                    vm.selectedSet.has(item.id) ||
                    Boolean(vm.movingItems?.has(item.id));
                  return (
                    <ObjectLayer key={item.id} object={vm.objectById.get(item.id)!} point={p}>
                    <BoardCardItem
                      item={item}
                      linkedBadge={vm.linkedBadgeByItemId.get(item.id)}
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
                      documentTools={vm.documentTools}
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
                    </ObjectLayer>
                  );
                })}

                {vm.lasso && <svg width="1" height="1" style={{position:"absolute",overflow:"visible",pointerEvents:"none",zIndex:22000}}>
                  <polygon points={vm.lasso.map(p=>p.x+","+p.y).join(" ")} stroke="var(--role-work)" fill="var(--role-work)" fillOpacity=".1" strokeWidth={1/vm.view.zoom}/>
                </svg>}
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
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        vm.focusNextMatch();
                      }
                    }}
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
                  run={handleCommand}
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
                  toneFilter={vm.toneFilter}
                  onToneFilterChange={vm.setToneFilter}
                  kindFilter={vm.kindFilter}
                  onKindFilterChange={vm.setKindFilter}
                  onOpenCommandPalette={() => {
                    vm.setSettingsOpen(false);
                    vm.setPaletteOpen(true);
                  }}
                  onOpenImportMarkdown={() => {
                    vm.setSettingsOpen(false);
                    vm.setImportMdOpen(true);
                  }}
                >
                  <BoardModes mode={vm.mode} change={mode=>{toggleMore(false);vm.changeMode(mode);}} />
                  <button type="button" aria-label="Mais ferramentas" aria-expanded={more} title={kind?blockLabels[kind]:"Mais ferramentas (/)"} onClick={()=>toggleMore(!more)}><Plus size={16}/><span>{vm.activeSection|| (kind?blockLabels[kind]:"Mais")}</span></button>
                </BoardControls>

                <BoardToolRail
                  key={vm.mode}
                  onNewBlock={kind?()=>vm.createBlock(kind):undefined}
                  mode={vm.mode}
                  documentToolsRef={vm.setDocumentTools}
                  onAddConcept={vm.mapItems.length ? () => {
                    const map = vm.activeMap ?? vm.mapItems.find(item => vm.selectedSet.has(item.id)) ?? vm.mapItems[0];
                    if (vm.selectedNode && vm.activeMap) vm.addMapChild(map, vm.selectedNode.nodeId);
                    else vm.addMapConcept(map);
                  } : undefined}
                  tool={vm.tool}
                  aiOpen={vm.aiOpen}
                  hasStickySelection={vm.selectedObjects.some(
                    (o) => o.item.sticky && !isBoardFrame(o.item),
                  )}
                  onChooseTool={vm.choose}
                  onCreateFrame={() => vm.createFrame(vm.selectedObjects.length > 0)}
                  onCreateText={() => vm.insertMark({ kind: "texto", tone: "done" })}
                  onCreateShape={vm.insertMark}
                  onCreateNote={() => vm.write({ id: "", title: "", content: "" })}
                  onCreateSheet={vm.createSheet}
                  onCreatePage={vm.createPage}
                  onCreateMap={vm.createMap}
                  onCreateMermaid={vm.createMermaid}
                  onCreateTable={vm.createTableFromSelection}
                  onCreateKanban={vm.createKanbanFromSelection}
                  onCreateTimeline={vm.createTimeline}
                  onOpenTemplates={() => vm.setTemplatesOpen(true)}
                  onAttachMaterial={()=>add()}
                  onToggleAi={() => vm.setAiOpen((v) => !v)}
                  onClearNode={() => vm.setSelectedNode(null)}
                />

                <button type="button" className={s.catalog} onClick={catalog}>
                  <List size={17} /> Catálogo
                </button>
              </div>
            )}

            {!vm.visible.length && !vm.searching && !vm.presenting && !vm.isDrawing && (
              <div className={s.empty}>
                <strong>{isBlockKind(vm.mode)?blockLabels[vm.mode]:{
                  planning: "Organize suas ideias",
                  documents: "Crie seu primeiro documento",
                  maps: "Comece com uma ideia central",
                  drawing: "Desenhe livremente no quadro",
                  diagrams: "Crie seu primeiro diagrama",
                }[vm.mode]}</strong>
                <p>Use a barra de ferramentas para começar.</p>
                {kind && <button onClick={()=>vm.createBlock(kind)}>Criar {blockLabels[kind]}</button>}
                {vm.mode === "planning" && <button onClick={() => vm.write({ id: "", title: "", content: "" })}>Criar nota</button>}
                {vm.mode === "documents" && <button onClick={vm.createSheet}>Criar documento</button>}
                {vm.mode === "maps" && <button onClick={() => vm.createMap(false)}>Criar mapa</button>}
                {vm.mode === "drawing" && <button onClick={() => vm.choose("pen")}>Usar caneta</button>}
                {vm.mode === "diagrams" && <button onClick={() => vm.insertMark({kind:"retângulo", tone:"work"})}>Inserir retângulo</button>}
              </div>
            )}

            {!vm.presenting && vm.tool === "select" && selected?.sticky && !isBoardFrame(selected) && !selected.layout?.locked && (
              <MarkTools item={selected} update={patch => vm.updateLibraryItem(selected.id, patch)}
                edit={() => vm.write({ ...selected, title: selected.title === "Sem título" ? "" : selected.title })} />
            )}
            <ResizeControls vm={vm} />
            {!vm.presenting && <BoardWorkbench vm={vm} open={more} toggle={toggleMore}/>}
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
              hasVisible={vm.visible.length > 0 || (!vm.searching)}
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
                only={vm.mode === "maps" ? "mindmap" : vm.mode === "diagrams" ? "mermaid" : undefined}
                boardTitle={documentItem.title}
                selectedItems={vm.selectedObjects.map((o) => o.item)}
                onApply={result => {
                  if (result.kind === "mindmap") vm.changeMode("maps");
                  if (result.kind === "mermaid") vm.changeMode("diagrams");
                  vm.applyAiResult(result);
                }}
                onClose={() => vm.setAiOpen(false)}
              />
            )}

            {!vm.presenting && vm.contextMenu && (
              <BoardActions
                canFrame={vm.mode === "planning" || vm.mode === "documents"}
                selected={vm.selectedObjects}
                rootId={documentItem.id}
                run={handleCommand}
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
                ) : vm.selectedLink && vm.tool === "select" ? (
                  <div className={s.linkInspector} role="group" aria-label="Propriedades da conexão">
                    <input
                      type="text"
                      aria-label="Rótulo da conexão"
                      placeholder="Rótulo da conexão…"
                      maxLength={60}
                      value={selectedLinkMeta?.label ?? ""}
                      onChange={(e) =>
                        vm.updateLinkMeta(vm.selectedLink!.key, { label: e.target.value })
                      }
                    />
                    <button
                      type="button"
                      onClick={() =>
                        vm.updateLinkMeta(vm.selectedLink!.key, {
                          style: selectedLinkMeta?.style === "solid" ? "dashed" : "solid",
                        })
                      }
                    >
                      {selectedLinkMeta?.style === "solid" ? "Tracejada" : "Sólida"}
                    </button>
                    <button
                      type="button"
                      aria-pressed={Boolean(selectedLinkMeta?.arrow)}
                      onClick={() =>
                        vm.updateLinkMeta(vm.selectedLink!.key, {
                          arrow: !selectedLinkMeta?.arrow,
                        })
                      }
                    >
                      {selectedLinkMeta?.arrow ? "Sem seta" : "Seta"}
                    </button>
                    <button
                      type="button"
                      aria-label="Remover conexão"
                      title="Remover conexão"
                      onClick={vm.removeSelectedLink}
                    >
                      <Trash2 size={15} />
                    </button>
                    <button
                      type="button"
                      aria-label="Fechar conexão"
                      title="Fechar"
                      onClick={() => vm.setSelectedLink(null)}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ) : vm.selectedObjects.length > 0 && vm.tool === "select" ? (
                  <BoardActions
                    canFrame={vm.mode === "planning" || vm.mode === "documents"}
                    selected={vm.selectedObjects}
                    rootId={documentItem.id}
                    run={handleCommand}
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
              onApply={template => {
                if (template === "fluxograma") vm.changeMode("diagrams");
                if (template === "estudo") vm.changeMode("maps");
                vm.applyTemplate(template);
              }}
            />
            <BoardCommandPalette
              paletteOpen={vm.paletteOpen}
              onClosePalette={() => vm.setPaletteOpen(false)}
              importMdOpen={vm.importMdOpen}
              onCloseImportMd={() => vm.setImportMdOpen(false)}
              onOpenImportMd={() => vm.setImportMdOpen(true)}
              onCommand={handleCommand}
              onImportMarkdown={vm.importMarkdown}
              hasSelection={vm.selectedObjects.length > 0}
              hasSingleItem={
                vm.selectedObjects.length === 1 && !isBoardFrame(vm.selectedObjects[0].item)
              }
              hasSingleFrame={
                vm.selectedObjects.length === 1 && isBoardFrame(vm.selectedObjects[0].item)
              }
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
