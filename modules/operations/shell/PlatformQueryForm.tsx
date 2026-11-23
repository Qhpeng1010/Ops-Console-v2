import { Children, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Button, Form, Space, type FormProps } from 'antd';
import { DownOutlined, UpOutlined } from '@ant-design/icons';

export type PlatformQueryColumns = 3 | 4;

export type PlatformQueryFormProps = Omit<FormProps, 'children'> & {
  /** The only supported desktop layouts are three or four columns. */
  columns?: PlatformQueryColumns;
  /** Add an expand / collapse control only when the request explicitly needs it. */
  collapsible?: boolean;
  defaultExpanded?: boolean;
  children?: ReactNode;
  /** Query and reset actions. They are always placed in the last grid column. */
  actions?: ReactNode;
};

function normalizeColumns(columns: number | undefined): PlatformQueryColumns {
  return columns === 4 ? 4 : 3;
}

export function PlatformQueryForm({
  columns,
  collapsible = false,
  defaultExpanded = false,
  children,
  actions,
  className,
  layout = 'horizontal',
  ...formProps
}: PlatformQueryFormProps) {
  const columnCount = normalizeColumns(columns);
  const items = Children.toArray(children);
  const canCollapse = collapsible && items.length > columnCount;
  const [expanded, setExpanded] = useState(defaultExpanded || !canCollapse);
  const visibleItems = canCollapse && !expanded ? items.slice(0, columnCount) : items;
  const queryGridRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const grid = queryGridRef.current;
    if (!grid) return undefined;

    const alignLabels = () => {
      const items = Array.from(grid.children).filter(child => child.classList.contains('ant-form-item'));
      const labelWidth = items.reduce((width, item) => {
        const label = item.querySelector<HTMLElement>('.ant-form-item-label');
        return Math.max(width, label?.getBoundingClientRect().width ?? 0);
      }, 0);
      items.forEach(item => {
        const row = item.querySelector<HTMLElement>('.ant-form-item-row');
        if (row) row.style.setProperty('--ops-query-label-width', `${labelWidth}px`);
      });
    };

    alignLabels();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(alignLabels) : undefined;
    observer?.observe(grid);
    window.addEventListener('resize', alignLabels);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', alignLabels);
    };
  }, [columnCount, expanded, visibleItems.length]);

  return <Form {...formProps} layout={layout} className={['platform-query-form', className].filter(Boolean).join(' ')}>
    <div ref={queryGridRef} className="platform-query-grid" style={{ '--ops-query-columns': columnCount } as CSSProperties}>
      {visibleItems}
      {(actions || canCollapse) && <div className="platform-query-actions">
        <Space size={8} wrap>
          {actions}
          {canCollapse && <Button type="link" icon={expanded ? <UpOutlined /> : <DownOutlined />} iconPlacement="end"
            aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
            {expanded ? '收起' : '展开'}
          </Button>}
        </Space>
      </div>}
    </div>
  </Form>;
}
