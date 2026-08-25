import React from 'react';
import type { ImportRecord } from '../types';
import { StatusBadge } from './StatusBadge';
import { AlertCircle } from 'lucide-react';

interface ValidationTableProps {
  records: ImportRecord[];
}

export const ValidationTable: React.FC<ValidationTableProps> = ({ records }) => {
  const renderCellText = (val: string | null) => {
    if (!val || val.trim() === '') {
      return <span className="text-slate-300 italic text-[11px]">Empty</span>;
    }
    return <span className="text-slate-800">{val}</span>;
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[11px]">
              <th className="py-3 px-4 w-14 text-center">Row</th>
              <th className="py-3 px-4 min-w-[140px]">Name</th>
              <th className="py-3 px-4 min-w-[180px]">Email</th>
              <th className="py-3 px-4 min-w-[130px]">Phone</th>
              <th className="py-3 px-4 min-w-[140px]">Company</th>
              <th className="py-3 px-4 min-w-[110px]">City</th>
              <th className="py-3 px-4 w-28">Status</th>
              <th className="py-3 px-4 min-w-[240px]">Validation Reasons</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-normal">
            {records.map((rec) => {
              const isRowInvalid = !rec.is_valid;
              return (
                <tr
                  key={rec.id || rec.row_number}
                  className={`transition-colors ${
                    isRowInvalid
                      ? 'bg-rose-50/20 hover:bg-rose-50/40'
                      : 'hover:bg-slate-50/60'
                  }`}
                >
                  {/* Row Number */}
                  <td className="py-3 px-4 text-center font-mono font-medium text-slate-500 text-[11px]">
                    #{rec.row_number}
                  </td>

                  {/* Name */}
                  <td className="py-3 px-4 font-medium">
                    {renderCellText(rec.name)}
                  </td>

                  {/* Email */}
                  <td className="py-3 px-4 font-mono text-[11px]">
                    {renderCellText(rec.email)}
                  </td>

                  {/* Phone */}
                  <td className="py-3 px-4">
                    {renderCellText(rec.phone)}
                  </td>

                  {/* Company */}
                  <td className="py-3 px-4">
                    {renderCellText(rec.company)}
                  </td>

                  {/* City */}
                  <td className="py-3 px-4">
                    {renderCellText(rec.city)}
                  </td>

                  {/* Status Badge */}
                  <td className="py-3 px-4">
                    <StatusBadge status={rec.is_valid ? 'Valid' : 'Invalid'} size="sm" />
                  </td>

                  {/* Validation Reasons */}
                  <td className="py-3 px-4">
                    {rec.is_valid ? (
                      <span className="text-slate-400 text-[11px]">&mdash;</span>
                    ) : rec.validation_reasons && rec.validation_reasons.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 py-0.5">
                        {rec.validation_reasons.map((reason, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-100 text-rose-800 border border-rose-200"
                          >
                            <AlertCircle className="w-3 h-3 text-rose-600 shrink-0" />
                            {reason}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-rose-100 text-rose-800">
                        Invalid
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ValidationTable;
