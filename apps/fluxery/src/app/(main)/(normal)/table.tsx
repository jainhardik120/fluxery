'use client';

import Link from 'next/link';

import { DataTable } from '@fluxery/design-system/components/data-table/data-table';
import { DataTableToolbar } from '@fluxery/design-system/components/data-table/data-table-toolbar';
import { useDataTable } from '@fluxery/design-system/hooks/use-data-table';

import { useTRPCQuery } from '@/server/react';

import CreateFlowDialog from '../create-flow-dialog';

const Table = () => {
  const { data = [] } = useTRPCQuery((trpc) => trpc.flow.listFlows.queryOptions());
  const { table } = useDataTable({
    data: data,
    columns: [
      {
        accessorKey: 'title',
        header: 'Title',
        cell: ({ row }) => {
          const { title } = row.original;
          const { id } = row.original;
          return <Link href={`/workflow/${id}`}>{title}</Link>;
        },
      },
      {
        accessorKey: 'createdAt',
        header: 'Created At',
        cell: ({ row }) => {
          const { createdAt } = row.original;
          return new Date(createdAt).toLocaleString();
        },
      },
      {
        accessorKey: 'updatedAt',
        header: 'Updated At',
        cell: ({ row }) => {
          const { updatedAt } = row.original;
          return new Date(updatedAt).toLocaleString();
        },
      },
    ],
    pageCount: 1,
    shallow: false,
  });
  return (
    <DataTable getItemValue={(item) => item.id} table={table}>
      <DataTableToolbar table={table}>
        <CreateFlowDialog />
      </DataTableToolbar>
    </DataTable>
  );
};
export default Table;
