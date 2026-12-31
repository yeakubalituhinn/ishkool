export interface PaginatedFlowItem {
  key: string;
  kind: "short-header" | "short" | "cq-header" | "cq" | "mcq-header" | "mcq" | "mcq-key" | "omr";
  isHeader?: boolean;
  height: number;
}

export interface PaginatedPage {
  pageIndex: number;
  columns: string[][]; // arrays of item keys per column
}

/**
 * Pack measured flow items greedily into real physical pages & columns.
 * Keeps section headers attached to their first item so no heading is orphaned at a column bottom.
 */
export function packFlowItemsIntoPages(params: {
  items: PaginatedFlowItem[];
  columnCount: number;
  firstPageColHeight: number;
  otherPageColHeight: number;
}): PaginatedPage[] {
  const { items, columnCount, firstPageColHeight, otherPageColHeight } = params;
  const cols = Math.max(1, columnCount);
  const firstMax = Math.max(120, firstPageColHeight);
  const otherMax = Math.max(120, otherPageColHeight);

  if (items.length === 0) {
    return [{ pageIndex: 0, columns: Array.from({ length: cols }, () => []) }];
  }

  const pages: PaginatedPage[] = [];
  let pageIndex = 0;
  let colIndex = 0;
  let usedHeight = 0;
  let currentPage: PaginatedPage = {
    pageIndex: 0,
    columns: Array.from({ length: cols }, () => []),
  };
  pages.push(currentPage);

  const getColLimit = (pIdx: number) => (pIdx === 0 ? firstMax : otherMax);

  const advanceColumn = () => {
    usedHeight = 0;
    if (colIndex + 1 < cols) {
      colIndex += 1;
    } else {
      pageIndex += 1;
      colIndex = 0;
      currentPage = {
        pageIndex,
        columns: Array.from({ length: cols }, () => []),
      };
      pages.push(currentPage);
    }
  };

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const limit = getColLimit(pageIndex);

    // Keep a section header paired with its immediate next question when checking fit
    const nextItem = item.isHeader && i + 1 < items.length ? items[i + 1] : null;
    const requiredHeight = item.height + (nextItem ? nextItem.height : 0);

    if (usedHeight > 0 && usedHeight + requiredHeight > limit) {
      advanceColumn();
    }

    currentPage.columns[colIndex].push(item.key);
    usedHeight += item.height;
  }

  // Filter out completely trailing empty pages just in case
  return pages.filter(
    (p, idx) => idx === 0 || p.columns.some((col) => col.length > 0),
  );
}
