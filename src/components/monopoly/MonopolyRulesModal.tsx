import { useState } from 'react';
import { BookOpen, X } from 'lucide-react';

interface MonopolyRulesModalProps {
  open: boolean;
  onClose: () => void;
}

type RulesTabId = 'goal' | 'turns' | 'properties' | 'jail' | 'finance';

const TABS: { id: RulesTabId; icon: string; shortLabel: string; title: string }[] = [
  { id: 'goal', icon: '🎯', shortLabel: 'Goal', title: '🎯 Goal & Basics' },
  { id: 'turns', icon: '🎲', shortLabel: 'Turns', title: '🎲 Turns & Doubles' },
  { id: 'properties', icon: '🏠', shortLabel: 'Rent & Build', title: '🏠 Properties, Rent & Building' },
  { id: 'jail', icon: '🚔', shortLabel: 'Jail & Cards', title: '🚔 Jail & Cards' },
  { id: 'finance', icon: '💼', shortLabel: 'Trade & Debt', title: '💼 Mortgage, Trade & Bankruptcy' },
];

export function MonopolyRulesModal({ open, onClose }: MonopolyRulesModalProps) {
  const [activeTab, setActiveTab] = useState<RulesTabId>('goal');

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Monopoly Classic Rules Guide"
      data-testid="monopoly-rules-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F242D]/45 backdrop-blur-xs p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl max-h-[86dvh] flex flex-col rounded-3xl bg-[#FAF7F2] border border-[#EAE4DC] shadow-[0_20px_60px_rgba(31,36,45,0.22)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-white border-b border-[#EAE4DC]">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-2xl bg-[#FFE8E2] text-[#FF6B57] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-[#1F242D] leading-tight truncate">
                Classic Monopoly — Rules Guide
              </h2>
              <p className="text-[11px] sm:text-xs font-medium text-[#6B7280]">
                Open anytime without pausing the room, voice call, or chat.
              </p>
            </div>
          </div>
          <button
            type="button"
            data-testid="monopoly-rules-close"
            onClick={onClose}
            aria-label="Close rules"
            className="w-9 h-9 rounded-full bg-[#FAF7F2] hover:bg-[#EFE9FB] border border-[#EAE4DC] text-[#1F242D] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-4 py-2.5 bg-white/75 border-b border-[#EAE4DC] overflow-x-auto">
          <div role="tablist" className="flex items-center gap-1.5 min-w-max">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`monopoly-rules-tab-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-extrabold transition-all whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#FF6B57] text-white shadow-[0_4px_12px_rgba(255,107,87,0.3)]'
                      : 'bg-white text-[#6B7280] border border-[#EAE4DC] hover:text-[#1F242D]'
                  }`}
                >
                  <span className="me-1">{tab.icon}</span>
                  <span>{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3 text-sm text-[#1F242D]">
          {activeTab === 'goal' && (
            <div className="space-y-3">
              <h3 className="text-base font-extrabold text-[#1F242D]">🎯 Goal & Basics</h3>
              <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 space-y-2">
                <p className="font-bold text-[#1F242D]">Win by bankrupting your opponent</p>
                <p className="text-xs sm:text-sm text-[#6B7280] leading-relaxed">
                  Buy streets, railroads, and utilities around the 40-space board, complete color
                  monopolies, build houses and hotels, and collect rent until your rival cannot pay.
                </p>
              </div>
              <ul className="space-y-2 text-xs sm:text-sm">
                <li className="rounded-2xl bg-white border border-[#EAE4DC] p-3 flex items-start gap-2.5">
                  <span className="text-base">💵</span>
                  <div>
                    <strong className="text-[#1F242D]">Starting Cash:</strong> Both players start on{' '}
                    <strong>GO</strong> with <strong>$1,500</strong> and distinct classic tokens.
                  </div>
                </li>
                <li className="rounded-2xl bg-white border border-[#EAE4DC] p-3 flex items-start gap-2.5">
                  <span className="text-base">➡️</span>
                  <div>
                    <strong className="text-[#1F242D]">Passing GO:</strong> Every time you pass or
                    land on GO, the Bank pays you <strong>+$200</strong> (except when sent directly
                    to Jail).
                  </div>
                </li>
                <li className="rounded-2xl bg-white border border-[#EAE4DC] p-3 flex items-start gap-2.5">
                  <span className="text-base">🅿️</span>
                  <div>
                    <strong className="text-[#1F242D]">Free Parking & Taxes:</strong> Free Parking
                    is a classic safe rest space (no money pot). Income Tax costs{' '}
                    <strong>$200</strong> and Luxury Tax costs <strong>$100</strong>.
                  </div>
                </li>
              </ul>
            </div>
          )}

          {activeTab === 'turns' && (
            <div className="space-y-3">
              <h3 className="text-base font-extrabold text-[#1F242D]">🎲 Turns & Doubles</h3>
              <ul className="space-y-2 text-xs sm:text-sm">
                <li className="rounded-2xl bg-white border border-[#EAE4DC] p-3 flex items-start gap-2.5">
                  <span className="text-base">🎲</span>
                  <div>
                    <strong className="text-[#1F242D]">Roll 2 Dice:</strong> Your token steps tile
                    by tile clockwise. Tap any board space anytime to inspect its full Title Deed.
                  </div>
                </li>
                <li className="rounded-2xl bg-white border border-[#EAE4DC] p-3 flex items-start gap-2.5">
                  <span className="text-base">✨</span>
                  <div>
                    <strong className="text-[#1F242D]">Rolling Doubles:</strong> If both dice show
                    the same number, resolve the space and roll again!
                  </div>
                </li>
                <li className="rounded-2xl bg-white border border-[#EAE4DC] p-3 flex items-start gap-2.5">
                  <span className="text-base">🚨</span>
                  <div>
                    <strong className="text-[#1F242D]">3 Consecutive Doubles:</strong> Speeding! On
                    your 3rd double in a row, you go straight to <strong>Jail</strong> immediately
                    without collecting $200.
                  </div>
                </li>
                <li className="rounded-2xl bg-white border border-[#EAE4DC] p-3 flex items-start gap-2.5">
                  <span className="text-base">✅</span>
                  <div>
                    <strong className="text-[#1F242D]">Manage & End Turn:</strong> After moving,
                    you may build/sell houses, mortgage/unmortgage, or propose a trade before
                    clicking <strong>End Turn</strong>.
                  </div>
                </li>
              </ul>
            </div>
          )}

          {activeTab === 'properties' && (
            <div className="space-y-3">
              <h3 className="text-base font-extrabold text-[#1F242D]">
                🏠 Properties, Rent & Building
              </h3>
              <ul className="space-y-2 text-xs sm:text-sm">
                <li className="rounded-2xl bg-white border border-[#EAE4DC] p-3">
                  <strong className="text-[#1F242D]">Buying & Auctions:</strong> Landing on an
                  unowned space lets you <strong>Buy</strong> at list price or send it to an
                  immediate <strong>Auction</strong> (bidding opens at $10).
                </li>
                <li className="rounded-2xl bg-white border border-[#EAE4DC] p-3">
                  <strong className="text-[#1F242D]">Color Monopolies (2× Rent):</strong> Owning
                  every street in a color group doubles unimproved rent and unlocks house building.
                </li>
                <li className="rounded-2xl bg-white border border-[#EAE4DC] p-3">
                  <strong className="text-[#1F242D]">Even Building & Hotels:</strong> Build evenly
                  across the color group (no street can be more than 1 house ahead). Four houses
                  upgrade into <strong>1 Hotel</strong>. Selling houses must also be even and
                  refunds <strong>50%</strong> of cost.
                </li>
                <li className="rounded-2xl bg-white border border-[#EAE4DC] p-3">
                  <strong className="text-[#1F242D]">Railroads & Utilities:</strong> Railroads pay{' '}
                  <strong>$25 / $50 / $100 / $200</strong> for 1 / 2 / 3 / 4 owned. Utilities pay{' '}
                  <strong>4× dice roll</strong> (1 owned) or <strong>10× dice roll</strong> (both
                  owned).
                </li>
              </ul>
            </div>
          )}

          {activeTab === 'jail' && (
            <div className="space-y-3">
              <h3 className="text-base font-extrabold text-[#1F242D]">🚔 Jail & Cards</h3>
              <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 space-y-1.5 text-xs sm:text-sm">
                <p className="font-bold text-[#1F242D]">3 Classic Ways to Leave Jail:</p>
                <ol className="list-decimal list-inside space-y-1 text-[#6B7280]">
                  <li>
                    <strong className="text-[#1F242D]">Pay $50 fine</strong> before rolling, then
                    roll and move normally.
                  </li>
                  <li>
                    <strong className="text-[#1F242D]">Use a Get Out of Jail Free card</strong>{' '}
                    (drawn from Chance or Community Chest).
                  </li>
                  <li>
                    <strong className="text-[#1F242D]">Roll for Doubles</strong> (up to 3 turns).
                    Rolling doubles exits immediately (no extra roll). Failing on the 3rd turn
                    requires paying $50 and moving by that roll.
                  </li>
                </ol>
              </div>
              <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 text-xs sm:text-sm text-[#6B7280]">
                <strong className="text-[#1F242D]">Still Active in Jail:</strong> While in Jail you
                still collect rent from your properties, trade, and manage houses or mortgages.
              </div>
              <div className="rounded-2xl bg-white border border-[#EAE4DC] p-3.5 text-xs sm:text-sm text-[#6B7280]">
                <strong className="text-[#1F242D]">Chance & Community Chest:</strong> Shuffled
                classic decks trigger advances, bank dividends, property repairs, partner payments,
                and Get Out of Jail Free cards.
              </div>
            </div>
          )}

          {activeTab === 'finance' && (
            <div className="space-y-3">
              <h3 className="text-base font-extrabold text-[#1F242D]">
                💼 Mortgage, Trade & Bankruptcy
              </h3>
              <ul className="space-y-2 text-xs sm:text-sm">
                <li className="rounded-2xl bg-white border border-[#EAE4DC] p-3">
                  <strong className="text-[#1F242D]">Mortgaging (50%):</strong> Open{' '}
                  <strong>💼 Properties</strong> to mortgage any unimproved property (0 houses on
                  its color group) for <strong>50% of its price</strong>. Mortgaged tiles collect{' '}
                  <strong>$0 rent</strong>.
                </li>
                <li className="rounded-2xl bg-white border border-[#EAE4DC] p-3">
                  <strong className="text-[#1F242D]">Unmortgaging (+10%):</strong> Lift a mortgage
                  anytime on your turn by paying the mortgage value plus <strong>10% interest</strong>.
                </li>
                <li className="rounded-2xl bg-white border border-[#EAE4DC] p-3">
                  <strong className="text-[#1F242D]">🤝 Player-to-Player Trading:</strong> Offer
                  cash, unimproved properties, and Get Out of Jail Free cards. Your opponent can{' '}
                  <strong>Accept</strong>, <strong>Decline</strong>, or <strong>Counter</strong>.
                </li>
                <li className="rounded-2xl bg-white border border-[#EAE4DC] p-3">
                  <strong className="text-[#1F242D]">Raise Funds & Bankruptcy:</strong> If you owe
                  more than your cash, sell houses or mortgage properties to cover the debt. If you
                  cannot pay, <strong>Declare Bankruptcy</strong> — your remaining assets transfer
                  to the creditor and your opponent wins!
                </li>
              </ul>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-white border-t border-[#EAE4DC] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 rounded-full bg-[#FF6B57] hover:bg-[#F25743] text-white text-xs sm:text-sm font-extrabold shadow-xs cursor-pointer transition-colors"
          >
            Got it!
          </button>
        </div>
      </div>
    </div>
  );
}
