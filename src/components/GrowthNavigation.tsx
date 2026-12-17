import { Trees, Compass, MessagesSquare, NotebookTabs } from 'lucide-react'
import type { AppTab } from '../types/village'

const tabs = [
  ['dashboard', '成長手帳', 'Growth Dashboard', Compass],
  ['companion', '陪練與樹洞', 'Local Companion', MessagesSquare],
  ['report', '成長週報', 'Weekly Growth Report', NotebookTabs],
] as const

export function GrowthNavigation({ tab, select }: { tab: AppTab; select: (tab: AppTab) => void }) {
  return <header className="flex flex-col gap-3 rounded-3xl bg-[#16463B] p-3 text-white lg:flex-row lg:items-center lg:p-4">
    <div className="flex items-center gap-2 px-1">
      <Trees className="text-[#E8A15B]" size={32} aria-hidden/>
      <div><h1 className="text-lg font-black">國中新生村 V2.0</h1>
        <p className="text-xs">Daily Growth Journey｜每日成長旅程</p>
        <p className="text-xs text-orange-100">記錄每一天的努力，看見每一步的成長。</p></div>
    </div>
    <nav aria-label="主要分頁" className="grid flex-1 grid-cols-3 gap-1">
      {tabs.map(([id, name, english, Icon]) => <button key={id} type="button"
        aria-current={tab === id ? 'page' : undefined} onClick={() => select(id)}
        className="flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-sm font-bold [&:not([aria-current]):hover]:bg-white/10 aria-[current=page]:bg-[#F6F4EA] aria-[current=page]:text-[#16463B] focus-visible:outline-amber-300 sm:text-base">
        <Icon size={20} aria-hidden/>{name}<span lang="en" className="hidden text-xs font-normal sm:block">{english}</span>
      </button>)}
    </nav>
  </header>
}
