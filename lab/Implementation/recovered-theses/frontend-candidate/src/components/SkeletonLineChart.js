import React from "react";

const SkeletonLineChart = () => {
  return (
    <div className="w-full h-[260px] bg-slate-100 rounded-xl animate-pulse flex items-end justify-between p-5 gap-2">
      <div className="w-full h-1/3 bg-slate-200/70 rounded" />
      <div className="w-full h-2/3 bg-slate-200/70 rounded" />
      <div className="w-full h-1/2 bg-slate-200/70 rounded" />
      <div className="w-full h-4/5 bg-slate-200/70 rounded" />
      <div className="w-full h-2/5 bg-slate-200/70 rounded" />
    </div>
  );
};

export default SkeletonLineChart;
