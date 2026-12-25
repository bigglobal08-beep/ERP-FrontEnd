"use client";

import { OrgChart } from "d3-org-chart";
import { ChevronsDownUp, ChevronsUpDown, Maximize, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef } from "react";
import type { IOrgNode, OrgNodeType } from "@/lib/adminEmployees/interface";

// d3-org-chart marca en cada dato si la tarjeta se ve (_expanded); se trabaja sobre copias para no tocar las props
type ChartNode = IOrgNode & { _expanded?: boolean };

// Con más tarjetas que esto se abre hasta los departamentos y cada uno se expande al hacer clic en su botón
const EXPAND_ALL_LIMIT = 60;

const ROLE_LABELS: Partial<Record<OrgNodeType, string>> = {
  director: "Director",
  leader: "Líder",
  manager: "Gerente",
  subManager: "Subgerente",
};

const NODE_WIDTH = 250;
const nodeHeight = (type: OrgNodeType) => (type === "company" ? 64 : type === "department" ? 72 : 96);

// nodeContent se pinta como HTML: todo texto que viene de la base se escapa
const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char] ?? char);

function cardHtml(node: IOrgNode, clickable: boolean): string {
  const name = escapeHtml(node.name);
  const box = `width:${NODE_WIDTH}px;height:${nodeHeight(node.type)}px`;

  if (node.type === "company") {
    return `<div style="${box}" class="bg-primary text-primary-content rounded-box flex items-center justify-center px-3 text-center font-bold shadow-sm">
      <span class="line-clamp-2">${name}</span>
    </div>`;
  }
  if (node.type === "department") {
    const total = node.total ?? 0;
    return `<div style="${box}" class="bg-base-200 border-base-300 rounded-box flex flex-col items-center justify-center border px-3 text-center">
      <span class="line-clamp-1 font-semibold">${name}</span>
      <span class="text-base-content/60 text-xs">${total} ${total === 1 ? "persona" : "personas"}</span>
    </div>`;
  }

  const role = ROLE_LABELS[node.type];
  const position = node.position ? escapeHtml(node.position) : "Sin puesto";
  const department = node.departmentName ? escapeHtml(node.departmentName) : "";
  return `<div style="${box}" class="bg-base-100 border-base-300 rounded-box flex flex-col justify-center gap-0.5 border px-3 shadow-sm ${clickable ? "hover:border-primary" : ""}" title="${department}">
    <div class="flex items-center gap-2">
      <span class="line-clamp-1 flex-1 text-sm font-semibold">${name}</span>
      ${role ? `<span class="badge badge-soft badge-primary badge-xs shrink-0">${role}</span>` : ""}
    </div>
    <span class="text-base-content/60 text-xs tabular-nums">#${node.employeeNumber ?? ""}</span>
    <span class="text-base-content/80 line-clamp-1 text-xs">${position}</span>
  </div>`;
}

/** Copia de los nodos con lo que se ve al inicio: todo si son pocos; si no, hasta los departamentos (cerrados). */
function initialNodes(nodes: IOrgNode[]): ChartNode[] {
  if (nodes.length <= EXPAND_ALL_LIMIT) return nodes.map((node) => ({ ...node, _expanded: true }));
  // Se ven los departamentos y todo lo que va arriba de ellos (empresa y la rama de Dirección)
  const parentOf = new Map(nodes.map((node) => [node.id, node.parentId]));
  const visible = new Set<string>();
  for (const node of nodes) {
    if (node.type !== "department") continue;
    for (let id: string | null | undefined = node.id; id && !visible.has(id); id = parentOf.get(id)) visible.add(id);
  }
  return nodes.map((node) => ({ ...node, _expanded: visible.has(node.id) }));
}

/**
 * El modo compacto de la librería acomoda en dos columnas todo lo que no tiene hijos, también los departamentos vacíos.
 * Los departamentos van siempre en línea: durante el cálculo se marcan con hijos (lista vacía) para que no los tome.
 * Las personas de un departamento sí siguen en dos columnas.
 */
function keepDepartmentsInLine(chart: OrgChart<ChartNode>) {
  const calculate = chart.calculateCompactFlexDimensions.bind(chart);
  chart.calculateCompactFlexDimensions = (root) => {
    const departments = root.descendants().filter((node) => node.data.type === "department" && !node.children);
    const previous = departments.map((node) => node.children);
    departments.forEach((node) => {
      node.children = [];
    });
    calculate(root);
    departments.forEach((node, index) => {
      node.children = previous[index];
    });
  };
}

export default function OrgChartCanvas({ nodes, onOpenEmployee }: { nodes: IOrgNode[]; onOpenEmployee?: (employeeId: string) => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<OrgChart<ChartNode> | null>(null);
  // El clic usa siempre la función más reciente sin volver a dibujar
  const openRef = useRef(onOpenEmployee);
  useEffect(() => {
    openRef.current = onOpenEmployee;
  });
  const clickable = !!onOpenEmployee;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const chart = new OrgChart<ChartNode>();
    chartRef.current = chart;
    keepDepartmentsInLine(chart);
    chart
      // Acepta el elemento aunque los tipos solo digan selector CSS
      .container(container as unknown as string)
      .svgHeight(container.clientHeight)
      .data(initialNodes(nodes))
      .nodeWidth(() => NODE_WIDTH)
      .nodeHeight((node) => nodeHeight(node.data.type))
      .childrenMargin(() => 48)
      .siblingsMargin(() => 16)
      .compactMarginBetween(() => 24)
      .compactMarginPair(() => 40)
      .nodeContent((node) => cardHtml(node.data, clickable && !!node.data.employeeId))
      .onNodeClick((node) => {
        if (node.data.employeeId) openRef.current?.(node.data.employeeId);
      })
      .render()
      .fit();
    return () => {
      // Quita el listener de resize de la ventana y el SVG
      chart.clear();
      chartRef.current = null;
    };
  }, [nodes, clickable]);

  const buttons = [
    { label: "Acercar", icon: ZoomIn, run: (chart: OrgChart<ChartNode>) => chart.zoomIn() },
    { label: "Alejar", icon: ZoomOut, run: (chart: OrgChart<ChartNode>) => chart.zoomOut() },
    { label: "Ajustar a la pantalla", icon: Maximize, run: (chart: OrgChart<ChartNode>) => chart.fit() },
    { label: "Expandir todo", icon: ChevronsUpDown, run: (chart: OrgChart<ChartNode>) => chart.expandAll().fit() },
    { label: "Contraer todo", icon: ChevronsDownUp, run: (chart: OrgChart<ChartNode>) => chart.collapseAll().fit() },
  ];

  return (
    <div className="border-base-300 bg-base-100 rounded-box relative overflow-hidden border">
      <div className="join bg-base-100 absolute top-2 right-2 z-10 shadow-sm">
        {buttons.map(({ label, icon: Icon, run }) => (
          <button
            key={label}
            type="button"
            className="btn btn-sm btn-square join-item"
            title={label}
            aria-label={label}
            onClick={() => chartRef.current && run(chartRef.current)}
          >
            <Icon className="size-4" aria-hidden="true" />
          </button>
        ))}
      </div>
      {/* Las líneas del organigrama toman el color del tema */}
      <div ref={containerRef} className="h-[70vh] min-h-96 w-full [&_.link]:stroke-base-content/25" />
    </div>
  );
}
