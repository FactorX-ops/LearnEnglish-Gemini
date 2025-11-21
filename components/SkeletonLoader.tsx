import React from 'react';

const SkeletonLoader: React.FC = () => {
  return (
    <div className="space-y-6 sm:space-y-8 pb-12 animate-pulse w-full max-w-full overflow-hidden">
      
      {/* Translation Section Skeleton */}
      <div className="bg-white rounded-2xl shadow-md border border-slate-100 overflow-hidden relative">
        <div className="px-5 py-4 sm:px-8 sm:py-6 border-b border-slate-50 flex items-center gap-4">
          <div className="h-8 w-8 bg-slate-200 rounded-lg"></div>
          <div className="h-6 w-32 bg-slate-200 rounded-md"></div>
        </div>
        <div className="p-5 sm:p-8 md:p-10 space-y-4">
          <div className="h-4 bg-slate-100 rounded w-full"></div>
          <div className="h-4 bg-slate-100 rounded w-full"></div>
          <div className="h-4 bg-slate-100 rounded w-11/12"></div>
          <div className="h-4 bg-slate-100 rounded w-full"></div>
          <div className="h-4 bg-slate-100 rounded w-3/4"></div>
        </div>
      </div>

      {/* Sentence Analysis Skeleton */}
      <div className="space-y-6">
        <div className="flex items-center gap-3 pl-2">
          <div className="w-8 h-8 bg-slate-200 rounded-lg"></div>
          <div className="h-6 w-24 bg-slate-200 rounded-md"></div>
        </div>

        {[1, 2].map((i) => (
          <div key={i} className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="px-4 py-4 sm:px-6 sm:py-5 border-b border-slate-100 flex gap-4 items-start">
              <div className="w-8 h-8 rounded-full bg-slate-200 flex-shrink-0"></div>
              <div className="flex-1 space-y-2">
                <div className="h-5 w-3/4 bg-slate-200 rounded"></div>
                <div className="h-4 w-1/2 bg-slate-100 rounded"></div>
              </div>
            </div>

            <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 relative">
              {/* Grammar Column */}
              <div className="space-y-5">
                <div className="h-5 w-20 bg-slate-200 rounded"></div>
                <div className="flex gap-2">
                   <div className="h-6 w-16 bg-slate-100 rounded-md"></div>
                   <div className="h-6 w-16 bg-slate-100 rounded-md"></div>
                </div>
                <div className="space-y-4">
                  <div>
                    <div className="h-3 w-12 bg-slate-200 rounded mb-1"></div>
                    <div className="h-4 w-full bg-slate-100 rounded"></div>
                  </div>
                  <div>
                    <div className="h-3 w-12 bg-slate-200 rounded mb-1"></div>
                    <div className="h-24 w-full bg-slate-50 rounded-lg border border-slate-100"></div>
                  </div>
                </div>
              </div>

              {/* Vocab Column */}
              <div className="space-y-5">
                 <div className="h-5 w-20 bg-slate-200 rounded"></div>
                 <div className="space-y-3">
                    <div className="h-20 w-full bg-slate-50 rounded-xl border border-slate-100"></div>
                    <div className="h-20 w-full bg-slate-50 rounded-xl border border-slate-100"></div>
                 </div>
              </div>
            </div>
          </div>
        ))}
      </div>
      
       {/* Summary Section Skeleton */}
      <div className="bg-slate-900 rounded-2xl shadow-xl p-6 sm:p-8">
        <div className="h-7 w-32 bg-slate-700 rounded mb-8"></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
           <div className="space-y-3">
              <div className="h-4 w-20 bg-slate-700 rounded"></div>
              <div className="h-2 bg-slate-800 rounded w-full"></div>
              <div className="h-2 bg-slate-800 rounded w-5/6"></div>
           </div>
           <div className="space-y-3">
              <div className="h-4 w-20 bg-slate-700 rounded"></div>
              <div className="h-2 bg-slate-800 rounded w-full"></div>
              <div className="h-2 bg-slate-800 rounded w-5/6"></div>
           </div>
           <div className="space-y-3">
              <div className="h-4 w-20 bg-slate-700 rounded"></div>
              <div className="h-2 bg-slate-800 rounded w-full"></div>
              <div className="h-2 bg-slate-800 rounded w-5/6"></div>
           </div>
        </div>
      </div>

    </div>
  );
};

export default SkeletonLoader;