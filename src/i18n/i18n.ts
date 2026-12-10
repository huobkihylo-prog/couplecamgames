import type { DiceSkin, Language, ParchisiColor } from '../types/duoplay';
import type { MonopolyColorGroup, MonopolyTokenId } from '../game/monopolyTypes';
import type { MirageCardType, MirageMaskId, MirageRelicType } from '../game/mirageTypes';
import type { Hez2ActionToast, Hez2Suit } from '../game/hez2Types';

export interface TranslationDictionary {
  langName: string;
  dir: 'ltr' | 'rtl';
  // Global / Brand / Toolbar
  brandName: string;
  splashPlayersBadge: string;
  splashLoading: string;
  roomLabel: string;
  lobbyShort: string;
  copyShort: string;
  copiedShort: string;
  backToRoomMenu: string;
  micShort: string;
  micActive: string;
  micMuted: string;
  micOff: string;
  enableMic: string;
  leaveRoom: string;
  leaveConfirmTitle: string;
  leaveConfirmBody: string;
  leaveConfirmCancel: string;
  leaveConfirmConfirm: string;
  youTag: string;
  hostTag: string;
  guestTag: string;
  playerTag: string;
  aiTag: string;
  statusReady: string;
  statusConnected: string;
  statusWaiting: string;
  orDivider: string;
  retryBtn: string;
  backBtn: string;
  closeBtn: string;
  // Toasts
  toastCodeCopied: string;
  toastLinkCopied: string;
  toastPlayerJoined: string;
  toastSoloStarted: string;
  toastRoomFull: string;
  // Welcome / Lobby (100% Pure Single Language — ZERO Mixing)
  welcomeBadge: string;
  welcomeNameQuestion: string;
  welcomeNamePlaceholder: string;
  welcomeNameHelper: string;
  lobbyHeadline: string;
  lobbySubtitlePrefix: string;
  lobbySubtitleStrong: string;
  lobbySubtitleSuffix: string;
  homeTagline: string;
  soloCta: string;
  yourNameLabel: string;
  yourNamePlaceholder: string;
  tabJoin: string;
  createBtn: string;
  creatingBtn: string;
  shareCodeLabel: string;
  copyCodeBtn: string;
  codeCopiedBtn: string;
  copyLinkBtn: string;
  linkCopiedBtn: string;
  waitingPartner: string;
  cancelBtn: string;
  joinCodeLabel: string;
  joinBtn: string;
  joiningBtn: string;
  errEnterNameCreate: string;
  errEnterNameJoin: string;
  errInvalidCode: string;
  // Room Menu (2-4 Players + Dice Skins + AI Opponents)
  roomMenuTitle: string;
  roomMenuSubtitle: string;
  roomMenuWaitingPlayers: string;
  roomMenuPlayersReady: string;
  roomMenuPlayersCountLabel: string;
  roomMenuOpenSeat: string;
  roomMenuOpenSeatHint: string;
  roomMenuAiOpponentsLabel: string;
  roomMenuAi1: string;
  roomMenuAi2: string;
  roomMenuAi3: string;
  roomMenuDiceLabel: string;
  roomMenuDice1: string;
  roomMenuDice2: string;
  roomMenuDiceHostHint: string;
  roomMenuModeLabel: string;
  roomMenuMode1v1: string;
  roomMenuMode4p: string;
  roomMenuParcheesiBadge: string;
  roomMenuParcheesiTitle: string;
  roomMenuParcheesiDesc: string;
  roomMenuPlayBtn: string;
  roomMenuPlayWaitingBtn: string;
  roomMenuGuestWaitingBadge: string;
  roomMenuMonopolyBadge: string;
  roomMenuMonopolyTitle: string;
  roomMenuMonopolyDesc: string;
  roomMenuMonopolyPlayBtn: string;
  roomMenuMonopolyRulesLink: string;
  roomMenuMonopolyTokenLabel: string;
  // 3D Dice Skins
  diceSkinTitle: string;
  diceSkinSimple: string;
  diceSkinGirly: string;
  diceSkinGolden: string;
  diceSkinQuickAria: string;
  // Voice & Audio
  voiceSpeaking: string;
  voiceListening: string;
  voiceMuted: string;
  voiceNoMic: string;
  voiceWaitingSlot: string;
  voiceStatusLive: string;
  voiceStatusLive4g: string;
  voiceStatusConnecting: string;
  voiceStatusReconnecting: string;
  voiceStatusWaiting: string;
  voiceStatusBlocked: string;
  voiceStatusRetryShort: string;
  tapToHearPartner: string;
  tapToEnableVoice: string;
  micUnavailableHint: string;
  micHttpsRequiredHint: string;
  micDeniedHint: string;
  micPermissionDenied: string;
  audioAndMicTitle: string;
  audioGameSounds: string;
  audioVoiceVolume: string;
  audioMicrophone: string;
  audioMicTest: string;
  audioStatusConnected: string;
  audioStatusReconnecting: string;
  audioStatusMicOff: string;
  audioRefreshBtn: string;
  audioDefaultMic: string;
  syncingMatch: string;
  micStatusActive: string;
  micStatusMuted: string;
  micStatusDenied: string;
  voicePeersConnected: string;
  reconnectVoiceBtn: string;
  soloWelcomeChat: string;
  // Live Chat & Reactions
  chatTitle: string;
  chatEmpty: string;
  chatPlaceholder: string;
  chatSendBtn: string;
  chatToggleLabel: string;
  chatOpenAria: string;
  chatCloseAria: string;
  chatDragAria: string;
  reactionThrowPrompt: string;
  reactionTapToThrowAria: string;
  reactionCooldownHint: string;
  reactionSfxMuteAria: string;
  reactionSfxUnmuteAria: string;
  reactionSoundboardLabel: string;
  reactionTomatoSplatPop: string;
  throwableRose: string;
  throwableConfetti: string;
  throwablePillow: string;
  throwableCrown: string;
  throwableTomato: string;
  sfxDrumroll: string;
  sfxTrombone: string;
  sfxApplause: string;
  sfxChaching: string;
  sfxEvillaugh: string;
  // Toolbar & Settings
  toolbarAiShort: string;
  toolbarAiMode: string;
  toolbarLivePrefix: string;
  toolbarLanguageLabel: string;
  toolbarSfxLabel: string;
  toolbarSettingsLabel: string;
  rulesShort: string;
  tradeShort: string;
  sfxOn: string;
  sfxOff: string;
  // Parcheesi In-Match
  parcheesiRollBtn: string;
  parcheesiRollingBtn: string;
  parcheesiChoosePawn: string;
  parcheesiWaitingTurn: string;
  parcheesiYourTurn: string;
  parcheesiBonusReady: string;
  parcheesiNoLegalMovesPassing: string;
  parcheesiNoLegalMovesBonus: string;
  parcheesiWinnerTitle: string;
  parcheesiPlayAgain: string;
  parcheesiRulesTitle: string;
  parcheesiRulesSubtitle: string;
  parcheesiRulesGoalTitle: string;
  parcheesiRulesGoalBody: string;
  parcheesiRulesExitTitle: string;
  parcheesiRulesExitBody: string;
  parcheesiRulesBonusTitle: string;
  parcheesiRulesBonusBody: string;
  parcheesiRulesSafeTitle: string;
  parcheesiRulesSafeBody: string;
  parcheesiRulesDoublesTitle: string;
  parcheesiRulesDoublesBody: string;
  parcheesiGotItBtn: string;
  // Monopoly In-Match & Modals
  monoPropertiesBtn: string;
  monoRollBtn: string;
  monoRollingBtn: string;
  monoEndTurnBtn: string;
  monoBuyBtn: string;
  monoAuctionBtn: string;
  monoPayFineBtn: string;
  monoUseJailCardBtn: string;
  monoPayDebtBtn: string;
  monoBankruptBtn: string;
  monoBankruptBadge: string;
  monoInJailBadge: string;
  monoYourTurn: string;
  monoWaitingFor: string;
  monoWinnerTitle: string;
  monoPlayAgain: string;
  monoDeedTitle: string;
  monoRentBase: string;
  monoRentMonopoly: string;
  monoRentHouse1: string;
  monoRentHouse2: string;
  monoRentHouse3: string;
  monoRentHouse4: string;
  monoRentHotel: string;
  monoHouseCostLabel: string;
  monoMortgageValueLabel: string;
  monoUnmortgageCostLabel: string;
  monoMortgagedStamp: string;
  monoBuildHouseBtn: string;
  monoBuildHotelBtn: string;
  monoSellHouseBtn: string;
  monoMortgageBtn: string;
  monoUnmortgageBtn: string;
  monoOwnerLabel: string;
  monoUnownedLabel: string;
  monoMyPropertiesTitle: string;
  monoNoPropertiesYet: string;
  monoCashLabel: string;
  monoNetWorthLabel: string;
  monoJailCardsLabel: string;
  monoAuctionTitle: string;
  monoCurrentBidLabel: string;
  monoHighestBidderLabel: string;
  monoNoBidsYet: string;
  monoYourBidTurn: string;
  monoWaitingBidder: string;
  monoBidBtn: string;
  monoPassBtn: string;
  monoPassedBadge: string;
  monoTradeTitle: string;
  monoTradeWithLabel: string;
  monoTradeYouOffer: string;
  monoTradeYouRequest: string;
  monoTradeSendBtn: string;
  monoTradeAcceptBtn: string;
  monoTradeDeclineBtn: string;
  monoTradeCounterBtn: string;
  monoTradeIncomingTitle: string;
  monoTradeWaitingResponse: string;
  monoTradeNoTradeableProps: string;
  monoChanceLabel: string;
  monoChestLabel: string;
  monoCardContinueBtn: string;
  monoRulesTitle: string;
  monoRulesSubtitle: string;
  monoRulesBasicsTitle: string;
  monoRulesBasicsBody: string;
  monoRulesBuyTitle: string;
  monoRulesBuyBody: string;
  monoRulesBuildTitle: string;
  monoRulesBuildBody: string;
  monoRulesJailTitle: string;
  monoRulesJailBody: string;
  monoRulesBankruptcyTitle: string;
  monoRulesBankruptcyBody: string;
  monoDebtBannerTitle: string;
  monoDebtBannerHint: string;
  monoRailroadRent1: string;
  monoRailroadRent2: string;
  monoRailroadRent3: string;
  monoRailroadRent4: string;
  monoUtilityDesc1: string;
  monoUtilityDesc2: string;
  // KEDBA : Mirage — High-Res 3D Voice Bluffing Card Game
  roomMenuMirageBadge: string;
  roomMenuMirageTitle: string;
  roomMenuMirageDesc: string;
  roomMenuMiragePlayBtn: string;
  roomMenuPlayersBadge: string;
  chooseYourMask: string;
  mirageMaskFalcon: string;
  mirageMaskCobra: string;
  mirageMaskLion: string;
  mirageMaskPhoenix: string;
  mirageMaskFalconSub: string;
  mirageMaskCobraSub: string;
  mirageMaskLionSub: string;
  mirageMaskPhoenixSub: string;
  mirageRelicSun: string;
  mirageRelicMoon: string;
  mirageRelicStar: string;
  mirageRelicCrown: string;
  mirageWildcardTag: string;
  mirageTargetLabel: string;
  mirageRoundLabel: string;
  mirageYourTurn: string;
  mirageSelectCardsHint: string;
  mirageMustCallKedbaHint: string;
  mirageWaitingTurn: string;
  miragePlayBtn: string;
  mirageKedbaBtn: string;
  mirageTablePotLabel: string;
  mirageTableEmptyHint: string;
  mirageRoundIntroTitle: string;
  mirageRoundIntroSub: string;
  mirageAccusedBy: string;
  mirageOutcomeKedba: string;
  mirageOutcomeTruth: string;
  mirageSealShattered: string;
  mirageEliminatedBadge: string;
  mirageSafeBadge: string;
  mirageSealsLeft: string;
  mirageSyncingTable: string;
  mirageWinnerTitle: string;
  mirageWinnerSubtitle: string;
  miragePlayAgain: string;
  mirageRulesTitle: string;
  mirageRulesSubtitle: string;
  mirageRulesStep1Title: string;
  mirageRulesStep1Body: string;
  mirageRulesStep2Title: string;
  mirageRulesStep2Body: string;
  mirageRulesStep3Title: string;
  mirageRulesStep3Body: string;
  mirageGotItBtn: string;
  // 8-Ball Pool
  roomMenuPoolBadge: string;
  roomMenuPoolTitle: string;
  roomMenuPoolDesc: string;
  roomMenuPoolPlayBtn: string;
  roomMenuPoolPlayersBadge: string;
  poolGuideLabel: string;
  poolGuideOn: string;
  poolGuideOff: string;
  poolGuideBadgeOn: string;
  poolGuideBadgeOff: string;
  readyActiveBtn: string;
  readyWaitingBtn: string;
  readyProgressBanner: string;
  readyAllReadyBadge: string;
  offlineBadge: string;
  poolAimMutualLabel: string;
  poolAimMutualOnHint: string;
  poolAimMutualOffHint: string;
  hostFailoverPromotedToast: string;
  hostFailoverRestoredToast: string;
  authSignInPill: string;
  authModalTitle: string;
  authModalSubtitle: string;
  authContinueGoogle: string;
  authTabSignIn: string;
  authTabSignUp: string;
  authPseudoLabel: string;
  authPseudoPlaceholder: string;
  authEmailLabel: string;
  authEmailPlaceholder: string;
  authPasswordLabel: string;
  authPasswordPlaceholder: string;
  authShowPasswordAria: string;
  authHidePasswordAria: string;
  authForgotPasswordLink: string;
  authResetTitle: string;
  authResetSubtitle: string;
  authResetSendBtn: string;
  authResetSentSuccess: string;
  authBackToSignIn: string;
  authSignInSubmitBtn: string;
  authSignUpSubmitBtn: string;
  authContinueGuestBtn: string;
  authSyncBenefitNote: string;
  authErrInvalidCredential: string;
  authErrEmailInUse: string;
  authErrWeakPassword: string;
  authErrInvalidEmail: string;
  authErrPopupClosed: string;
  authErrPopupBlocked: string;
  authErrProviderDisabled: string;
  authErrNetwork: string;
  authErrTooManyRequests: string;
  authErrUnauthorizedDomain: string;
  authErrGeneric: string;
  authErrPseudoRequired: string;
  profileTitle: string;
  profileProviderGoogle: string;
  profileProviderEmail: string;
  profileProviderGuest: string;
  profileCloudSynced: string;
  profileLocalOnly: string;
  profilePseudoSaveBtn: string;
  profilePseudoSavedToast: string;
  profileCoinsLabel: string;
  profileStatsPlayed: string;
  profileStatsWins: string;
  profileStatsPoints: string;
  profileUnlocksTitle: string;
  profileKitchenMapsLabel: string;
  profileHeistMapsLabel: string;
  profilePoolCuesLabel: string;
  profileUpgradeAccountBtn: string;
  profileUpgradeAccountHint: string;
  profileSignOutBtn: string;
  profileSignOutConfirmTitle: string;
  profileSignOutConfirmYes: string;
  profileSignOutConfirmCancel: string;
  profileSignOutDisabledInMatch: string;
  profileSignedInToast: string;
  profileSignedOutToast: string;
  poolSkinLabel: string;
  poolSkinClassic: string;
  poolSkinGirly: string;
  poolSkinGolden: string;
  poolSolids: string;
  poolStripes: string;
  poolOpenTable: string;
  poolEightBallShot: string;
  poolBallInHand: string;
  poolBallInHandHint: string;
  poolPlaceConfirm: string;
  poolPlaceInvalid: string;
  poolFoul: string;
  poolScratch: string;
  poolFoulNoHit: string;
  poolFoulWrongBall: string;
  poolFoulNoRail: string;
  poolFoulIllegalBreak: string;
  poolEightRespot: string;
  poolYourTurn: string;
  poolBreakShot: string;
  poolWaitingTurn: string;
  poolSpinTitle: string;
  poolSpinReset: string;
  poolSpinAria: string;
  poolPowerPullHint: string;
  poolFineAimLeftAria: string;
  poolFineAimRightAria: string;
  poolFullscreenEnter: string;
  poolFullscreenExit: string;
  poolCueSelectorBtn: string;
  poolCueSelectorTitle: string;
  poolCueSelectorSubtitle: string;
  landscapeEnterRotate: string;
  landscapeExitRotate: string;
  poolSpectatorBadge: string;
  poolSwapPlayersBtn: string;
  poolRematchBtn: string;
  poolWinTitle: string;
  poolWinSubEight: string;
  poolWinSubEarlyEight: string;
  poolWinSubScratchEight: string;
  poolWinSubWrongPocketEight: string;
  poolShotClockLabel: string;
  poolShotClockOn: string;
  poolShotClockOff: string;
  poolCallPocketLabel: string;
  poolCallPocketPrompt: string;
  poolCallPocketSelected: string;
  poolTimeFoul: string;
  poolBadgeStreak: string;
  poolBadgeBank: string;
  poolBadgeCombo: string;
  poolBadgeRunOut: string;
  poolStatAccuracy: string;
  poolStatBestStreak: string;
  poolStatFouls: string;
  poolNextChallengerBtn: string;
  poolQueueNextUp: string;
  poolPowerCancelHint: string;
  poolRulesTitle: string;
  poolRulesSubtitle: string;
  poolRulesStep1Title: string;
  poolRulesStep1Body: string;
  poolRulesStep2Title: string;
  poolRulesStep2Body: string;
  poolRulesStep3Title: string;
  poolRulesStep3Body: string;
  // Hez 2 (Moroccan Carta)
  roomMenuHez2Badge: string;
  roomMenuHez2Title: string;
  roomMenuHez2Desc: string;
  roomMenuHez2PlayBtn: string;
  hez2ShortTitle: string;
  hez2YourTurnPrompt: string;
  hez2WaitingTurn: string;
  hez2NoPlayableTapDraw: string;
  hez2UnderAttack7Prompt: string;
  hez2UnderAttack6Prompt: string;
  hez2DrawAction: string;
  hez2WishBadge: string;
  hez2ChooseSuitTitle: string;
  hez2ChooseSuitHeader: string;
  hez2ChooseSuitSubtitle: string;
  hez2ChoosingSuitWait: string;
  hez2WishedSuitLabel: string;
  hez2TablePotLabel: string;
  hez2YourTurnShort: string;
  hez2OtherTurnShort: string;
  hez2StakeLocked: string;
  hez2CoinsWon: string;
  hez2WatchingOthersLive: string;
  hez2YourHandAria: string;
  hez2RoundOverTitle: string;
  hez2RoundOverSubtitle: string;
  hez2RematchBtn: string;
  hez2RulesTitle: string;
  hez2RulesSubtitle: string;
  hez2RuleGoalTitle: string;
  hez2RuleGoalBody: string;
  hez2Rule7Title: string;
  hez2Rule7Body: string;
  hez2Rule6Title: string;
  hez2Rule6Body: string;
  hez2Rule2Title: string;
  hez2Rule2Body: string;
  hez2Rule11Title: string;
  hez2Rule11Body: string;
  hez2RulePodiumTitle: string;
  hez2RulePodiumBody: string;
  // Luxury VIP Casino Virtual Coin Betting (100% Pure Single Language)
  casinoWalletLabel: string;
  casinoCoinsUnit: string;
  casinoFreeRefillBtn: string;
  casinoClaimingRefillBtn: string;
  casinoRefillToast: string;
  casinoRefillAvailableIn: string;
  casinoStakeTitle: string;
  casinoStakeSubtitle: string;
  casinoStakeHostOnly: string;
  casinoStakeFreeLabel: string;
  casinoStakeFreeShort: string;
  casinoPotLabel: string;
  casinoProjectedPot: string;
  casinoEntryBetLabel: string;
  casinoInsufficientShort: string;
  casinoAnteBanner: string;
  casinoWinBannerTitle: string;
  casinoPodiumSplitHint: string;
  casinoFriendlyTag: string;
  // PWA Install Banner & Shareable Invite Links
  pwaBannerTitle: string;
  pwaBannerSub: string;
  pwaInstallBtn: string;
  pwaIosPillBtn: string;
  pwaIosGuideTitle: string;
  pwaIosStep1: string;
  pwaIosStep2: string;
  pwaDismissAria: string;
  inviteReadyBadge: string;
  inviteReadyHint: string;
  shareInviteBtn: string;
  shareInviteText: string;
  toastInviteShared: string;
  // Error Boundary & Reconnect
  errorBoundaryTitle: string;
  errorBoundarySub: string;
  reconnectingTitle: string;
  adSponsored: string;
  // Reorganized Room Lobby, Pre-Match Setup & Fluid Scoreboard
  chooseYourDice: string;
  chooseYourCue: string;
  startMatchBtn: string;
  readyBtn: string;
  playBreakBtn: string;
  overallTab: string;
  winRateLabel: string;
  waitingEllipsis: string;
  copyCodeTitle: string;
  rankingBtnLabel: string;
  scoreboardTitle: string;
  scoreboardPointsUnit: string;
  scoreboardEmptyTitle: string;
  scoreboardEmptyHint: string;
  scoreboardResetBtn: string;
  scoreboardResetConfirmBtn: string;
  scoreboardResetCancelBtn: string;
  scoreboardBreakdownTitle: string;
  scoreboardWinsShort: string;
  lobbyStartGameBtn: string;
  lobbySoloBadge: string;
  lobbyPlayersRange2to4: string;
  lobbyPlayersRange1v1: string;
  lobbyGameShortHez2: string;
  lobbyGameShortPool: string;
  lobbyGameShortParcheesi: string;
  lobbyGameShortMonopoly: string;
  lobbyGameShortMirage: string;
  cueClassicLabel: string;
  cueGirlyLabel: string;
  cueGoldenLabel: string;
  cueClassicSub: string;
  cueGirlySub: string;
  cueGoldenSub: string;
  diceGearSavedHint: string;
  preMatchGuestHint: string;
  selectedBadge: string;
  tableStakesLabel: string;
  lobbyPotShort: string;
  bannerTagHez2: string;
  bannerTagPool: string;
  bannerTagParcheesi: string;
  bannerTagMonopoly: string;
  bannerTagMirage: string;
  bannerTagImpostor: string;
  lobbyPlayersRange3to4Voice: string;
  lobbyGameShortImpostor: string;
  lobbyShortLabel: string;
  rulesBtn: string;
  close: string;
  gotIt: string;
  youShort: string;
  unmuteMic: string;
  muteMic: string;
  playAgain: string;
  impostorTitleShort: string;
  impostorPreMatchTitle: string;
  impostorModeLabel: string;
  impostorModeBarra: string;
  impostorModeBarraSub: string;
  impostorModeUndercover: string;
  impostorModeUndercoverSub: string;
  impostorCategoryLabel: string;
  impostorSyncingStage: string;
  impostorPhaseRoleReveal: string;
  impostorPhaseClueRound: string;
  impostorPhaseDebate: string;
  impostorPhaseVoting: string;
  impostorPhaseReveal: string;
  impostorPhaseLastChance: string;
  impostorGameOverTitle: string;
  impostorRoleRevealHint: string;
  impostorHoldToPeek: string;
  impostorReleaseToHide: string;
  impostorYouAreImpostor: string;
  impostorImpostorTip: string;
  impostorSecretWordLabel: string;
  impostorIntruderWordLabel: string;
  impostorCrewTip: string;
  impostorKeepSecretNote: string;
  impostorReadyBtn: string;
  impostorWaitingReady: string;
  impostorGivesClueBanner: string;
  impostorDebateBanner: string;
  impostorVotingBanner: string;
  impostorTieVoteBanner: string;
  impostorExposedBanner: string;
  impostorInnocentBlamedBanner: string;
  impostorVotedStamp: string;
  impostorStampExposed: string;
  impostorStampInnocent: string;
  impostorTapToVote: string;
  impostorLastChanceSelfPrompt: string;
  impostorLastChanceWatchPrompt: string;
  impostorCrewWinsTitle: string;
  impostorImpostorWinsTitle: string;
  impostorWasImpostorLabel: string;
  impostorWasIntruderLabel: string;
  impostorReasonGuessedWord: string;
  impostorReasonFailedGuess: string;
  impostorReasonCaughtUndercover: string;
  impostorReasonSurvivedTie: string;
  impostorReasonSurvivedVote: string;
  impostorPeekMiniBtn: string;
  impostorClueInputPlaceholder: string;
  impostorDoneNextBtn: string;
  impostorListenCloselyHint: string;
  impostorVoteNowBtn: string;
  impostorVoteLockedHint: string;
  impostorTapCharacterHint: string;
  impostorDrumrollHint: string;
  impostorLastChanceFooterHint: string;
  impostorRulesTitle: string;
  impostorRulesSubtitle: string;
  impostorRuleStep1Title: string;
  impostorRuleStep1Desc: string;
  impostorRuleStep2Title: string;
  impostorRuleStep2Desc: string;
  impostorRuleStep3Title: string;
  impostorRuleStep3Desc: string;
  impostorRuleStep4Title: string;
  impostorRuleStep4Desc: string;
  lobbyGameShortOneBody: string;
  bannerTagOneBody: string;
  lobbyPlayersRange2to3Coop: string;
  lobbyGameShortKitchen: string;
  bannerTagKitchen: string;
  lobbyPlayersRange1to4: string;
  kitchenTakePlaceBtn: string;
  kitchenWorkBtn: string;
  kitchenChopLabel: string;
  kitchenWashLabel: string;
  kitchenServedCounter: string;
  kitchenPointsShort: string;
  kitchenControlsHint: string;
  kitchenRecipesBtnLabel: string;
  kitchenRecipesModalTitle: string;
  kitchenRecipesModalSubtitle: string;
  kitchenRecipesClose: string;
  kitchenRecipeChopTag: string;
  kitchenRecipeNoBurn: string;
  kitchenRecipeOrLabel: string;
  kitchenItemPlate: string;
  kitchenItemDirtyPlate: string;
  kitchenItemChoppedSuffix: string;
  kitchenItemBurntLabel: string;
  kitchenItemTaginePot: string;
  kitchenItemCouscoussier: string;
  kitchenItemTeapot: string;
  kitchenItemExtinguisher: string;
  kitchenStationMajmar: string;
  kitchenStationCouscous: string;
  kitchenStationGriddle: string;
  kitchenStationTeaBurner: string;
  kitchenStationPizzaOven: string;
  kitchenStationCuttingBoard: string;
  kitchenStationServingPass: string;
  kitchenStationPlateStack: string;
  kitchenStationDirtyReturn: string;
  kitchenStationSink: string;
  kitchenStationTrash: string;
  kitchenStationCounter: string;
  chatDropToHide: string;
  chatRestoreAria: string;
  kitchenWebglRecovering: string;
  kitchenRulesTitle: string;
  kitchenRulesSubtitle: string;
  kitchenRulesDesc1: string;
  kitchenRulesDesc2: string;
  kitchenRulesDesc3: string;
  kitchenExtinguishLabel: string;
  kitchenGoBanner: string;
  kitchenTipShort: string;
  kitchenWrongDishToast: string;
  kitchenFireAlertPill: string;
  kitchenFinal30sToast: string;
  kitchenEndSuccessTitle: string;
  kitchenEndFailTitle: string;
  kitchenEndSubtitleSuccess: string;
  kitchenEndSubtitleFail: string;
  kitchenStatOrdersServed: string;
  kitchenStatTotalScore: string;
  kitchenStatExpiredOrders: string;
  kitchenStatFiresExtinguished: string;
  kitchenPlayAgainBtn: string;
  kitchenBackToSalonBtn: string;
  kitchenWaitingHostRematch: string;
  kitchenSquadLabel: string;
  kitchenCoopSyncing: string;
  kitchenChefFallbackPrefix: string;
  kitchenPreMatchTitle: string;
  kitchenPreMatchSub: string;
  coopFreeModeLabel: string;
  kitchenChefGenderTitle: string;
  kitchenChefBoyLabel: string;
  kitchenChefGirlLabel: string;
  kitchenStakePayoutPreview: string;
  kitchenFreeTipPreview: string;
  kitchenCoinRewardLabel: string;
  kitchenCoinLostStakeLabel: string;
  kitchenJoystickAria: string;
  kitchenScoreboardBestScore: string;
  kitchenScoreboardDishes: string;
  kitchenEndSubtitleFailPrefix: string;
  kitchenEndSubtitleFailSuffix: string;
  kitchenMapSelectorLabel: string;
  kitchenMapRandom: string;
  kitchenMapLockedHint: string;
  kitchenMapRandomUnlockBadge: string;
  kitchenMapRandomLockedHint: string;
  kitchenMapUnlockedBanner: string;
  kitchenAllMapsMasteredBanner: string;
  kitchenNextMapBtn: string;
  oneBodyBackToSalon: string;
  oneBodyRoleEyes: string;
  oneBodyRoleLegs: string;
  oneBodyRoleHands: string;
  oneBodyCctvRec: string;
  oneBodyEyesStatus: string;
  oneBodyLegsControlsHint: string;
  oneBodyHandsNoObject: string;
  oneBodyStationLaserBox: string;
  oneBodyStationKeypad: string;
  oneBodyStationVaultLock: string;
  oneBodyStationDiamondCase: string;
  oneBodyRulesTitle: string;
  oneBodyRulesSubtitle: string;
  oneBodyRuleEyesDesc: string;
  oneBodyRuleLegsDesc: string;
  oneBodyRuleHandsDesc: string;
  oneBodyCoughBtn: string;
  oneBodyCoughBubble: string;
  oneBodyAlertsLabel: string;
  oneBodyAlertLaser: string;
  oneBodyAlertGuard: string;
  oneBodyVaultCodeLabel: string;
  oneBodyObjLasers: string;
  oneBodyObjKeypad: string;
  oneBodyObjLock: string;
  oneBodyObjDiamond: string;
  oneBodyObjExit: string;
  oneBodyStationSolved: string;
  oneBodyWireTitle: string;
  oneBodyWireHint: string;
  oneBodyWireCyan: string;
  oneBodyWireRed: string;
  oneBodyWireAmber: string;
  oneBodyWireEmerald: string;
  oneBodyKeypadTitle: string;
  oneBodyKeypadAskEyes: string;
  oneBodyKeypadError: string;
  oneBodySafeTitle: string;
  oneBodySafeHint: string;
  oneBodySafeLockBtn: string;
  oneBodyDiamondTitle: string;
  oneBodyDiamondHint: string;
  oneBodyDiamondHoldBtn: string;
  oneBodyDiamondGrabBtn: string;
  oneBodyVaultOpenedToast: string;
  oneBodyLasersOffToast: string;
  oneBodyDiamondStolenToast: string;
  oneBodyExtractedTitle: string;
  oneBodyExtractedSubtitle: string;
  oneBodyReplayBtn: string;
  oneBodySwapAutoOn: string;
  oneBodySwapAutoOff: string;
  oneBodyShortCircuitWarnPrefix: string;
  oneBodyNewRolePrefix: string;
  oneBodyVictoryTitle: string;
  oneBodyDefeatTitle: string;
  oneBodyGradeLabel: string;
  oneBodyStatTimeLeft: string;
  oneBodyStatAlerts: string;
  oneBodyStatSwaps: string;
  oneBodyChecklistTitle: string;
  oneBodyPlayAgainBtn: string;
  oneBodyObjectInRange: string;
  oneBodyWaitingForHost: string;
  oneBodyLeaveMatchBtn: string;
  oneBodySyncingMission: string;
  oneBodyRoleCoPilot: string;
  oneBodyRoleEyesHands: string;
  oneBodyModeDuo: string;
  oneBodyModeTrio: string;
  oneBodyKeypadClear: string;
  oneBodyKeypadOk: string;
  oneBodyRestoring3D: string;
  oneBodyMapSelectorLabel: string;
  oneBodyMapRandom: string;
  oneBodyMapLockedHint: string;
  oneBodyMapRandomUnlockBadge: string;
  oneBodyMapRandomLockedHint: string;
  oneBodyMapUnlockedBanner: string;
  oneBodyAllMapsMasteredBanner: string;
  oneBodyNextMapBtn: string;
  oneBodyPreMatchTitle: string;
  oneBodyPreMatchSub: string;
  oneBodyVaultRewardLabel: string;
  oneBodyFreeBonusLabel: string;
  oneBodyStakeLostLabel: string;
  oneBodyBestGradeShort: string;
  oneBodyBestTimeShort: string;
  oneBodyCameraSwitcherAria: string;
  oneBodyDuoSwitcherAria: string;
  oneBodyAgentFallbackName: string;
}

export const TRANSLATIONS: Record<Language, TranslationDictionary> = {
  fr: {
    langName: 'Français',
    dir: 'ltr',
    brandName: 'TitritGames',
    splashPlayersBadge: '2 à 4 Joueurs',
    splashLoading: 'Chargement...',
    roomLabel: 'Salon',
    lobbyShort: 'Salon',
    copyShort: 'Copier',
    copiedShort: 'Copié',
    backToRoomMenu: 'Menu du salon',
    micShort: 'Micro',
    micActive: 'Micro actif',
    micMuted: 'Micro coupé',
    micOff: 'Micro inactif',
    enableMic: 'Activer le micro',
    leaveRoom: 'Quitter le salon',
    leaveConfirmTitle: 'Quitter le salon ?',
    leaveConfirmBody: 'Tu vas quitter la partie et l’appel vocal en cours.',
    leaveConfirmCancel: 'Rester',
    leaveConfirmConfirm: 'Oui, quitter',
    youTag: '(Toi)',
    hostTag: 'Hôte',
    guestTag: 'Invité',
    playerTag: 'Joueur',
    aiTag: 'IA',
    statusReady: 'Prêt',
    statusConnected: 'Connecté',
    statusWaiting: 'En attente',
    orDivider: 'OU',
    retryBtn: 'Réessayer',
    backBtn: 'Retour',
    closeBtn: 'Fermer',
    toastCodeCopied: 'Code copié !',
    toastLinkCopied: 'Lien d’invitation copié !',
    toastPlayerJoined: 'Un joueur a rejoint le salon !',
    toastSoloStarted: 'Mode IA prêt !',
    toastRoomFull: 'Ce salon est complet (4 joueurs maximum).',
    welcomeBadge: 'Bienvenue',
    welcomeNameQuestion: 'Quel est ton nom ?',
    welcomeNamePlaceholder: 'Ex : Alex (vide = Joueur 1 par défaut)',
    welcomeNameHelper: 'Si vide, un nom par défaut (Joueur 1 à Joueur 4) te sera attribué.',
    lobbyHeadline: 'Parcheesi & Monopoly de 2 à 4 joueurs, vocal en direct.',
    lobbySubtitlePrefix: 'Crée un salon privé pour jouer à ',
    lobbySubtitleStrong: 'Parcheesi et Monopoly Classique',
    lobbySubtitleSuffix: ' jusqu’à 4 joueurs avec audio cristallin, chat et dés 3D.',
    homeTagline: 'Salons privés · 2 à 4 joueurs',
    soloCta: 'Jouer avec l’IA',
    yourNameLabel: 'Ton prénom',
    yourNamePlaceholder: 'Ex : Alex, Léa, Sam…',
    tabJoin: 'Rejoindre un salon',
    createBtn: 'Créer un salon',
    creatingBtn: 'Création…',
    shareCodeLabel: 'Code du salon',
    copyCodeBtn: 'Copier le code',
    codeCopiedBtn: 'Copié !',
    copyLinkBtn: 'Copier le lien',
    linkCopiedBtn: 'Lien copié !',
    waitingPartner: 'En attente des autres joueurs…',
    cancelBtn: 'Annuler',
    joinCodeLabel: 'Code à 4 caractères',
    joinBtn: 'Rejoindre',
    joiningBtn: 'Connexion…',
    errEnterNameCreate: 'Indique ton prénom pour créer le salon.',
    errEnterNameJoin: 'Indique ton prénom avant de rejoindre.',
    errInvalidCode: 'Saisis le code complet à 4 caractères du salon.',
    roomMenuTitle: 'Salon TitritGames',
    roomMenuSubtitle: 'Jusqu’à 4 joueurs au micro. L’hôte choisit Parcheesi, Monopoly ou MIRAGE.',
    roomMenuWaitingPlayers: 'En attente d’un joueur…',
    roomMenuPlayersReady: 'Prêts à jouer !',
    roomMenuPlayersCountLabel: 'Joueurs',
    roomMenuOpenSeat: 'Place libre',
    roomMenuOpenSeatHint: 'Partage le code du salon',
    roomMenuAiOpponentsLabel: 'Adversaires IA',
    roomMenuAi1: '1 IA (2J)',
    roomMenuAi2: '2 IA (3J)',
    roomMenuAi3: '3 IA (4J)',
    roomMenuDiceLabel: 'Nombre de dés',
    roomMenuDice1: '1 Dé',
    roomMenuDice2: '2 Dés',
    roomMenuDiceHostHint: 'Choix de l’hôte',
    roomMenuModeLabel: 'Plateau',
    roomMenuMode1v1: '2 Joueurs',
    roomMenuMode4p: '4 Joueurs',
    roomMenuParcheesiBadge: 'PLATEAU CLASSIQUE · 68 CASES',
    roomMenuParcheesiTitle: 'Parcheesi Royal',
    roomMenuParcheesiDesc: 'De 2 à 4 joueurs, sortie sur 5, captures +20, arrivée +10.',
    roomMenuPlayBtn: 'Lancer Parcheesi',
    roomMenuPlayWaitingBtn: 'En attente d’un joueur…',
    roomMenuGuestWaitingBadge: 'En attente que l’hôte lance une partie…',
    roomMenuMonopolyBadge: 'PLATEAU COMPLET · 40 CASES',
    roomMenuMonopolyTitle: 'Monopoly Classique',
    roomMenuMonopolyDesc: 'Achats, enchères, maisons & hôtels, échanges entre 2 à 4 joueurs.',
    roomMenuMonopolyPlayBtn: 'Lancer Monopoly',
    roomMenuMonopolyRulesLink: 'Règles',
    roomMenuMonopolyTokenLabel: 'Ton pion',
    diceSkinTitle: 'Style des dés 3D',
    diceSkinSimple: 'Simple',
    diceSkinGirly: 'Girly',
    diceSkinGolden: 'Doré',
    diceSkinQuickAria: 'Changer le style des dés 3D',
    voiceSpeaking: 'Parle…',
    voiceListening: 'Audio actif',
    voiceMuted: 'Micro coupé',
    voiceNoMic: 'Chat uniquement',
    voiceWaitingSlot: 'Place disponible',
    voiceStatusLive: 'Vocal actif',
    voiceStatusLive4g: 'Vocal 4G',
    voiceStatusConnecting: 'Connexion audio…',
    voiceStatusReconnecting: 'Reconnexion…',
    voiceStatusWaiting: 'En attente…',
    voiceStatusBlocked: 'Vocal bloqué — Réessayer',
    voiceStatusRetryShort: 'Réessayer',
    tapToHearPartner: 'Appuyer pour activer le vocal',
    tapToEnableVoice: 'Appuyer pour activer le vocal',
    micUnavailableHint: 'Micro indisponible sur cet appareil — tu peux toujours entendre et discuter.',
    micHttpsRequiredHint: 'Connexion HTTPS sécurisée requise pour le micro — tu peux toujours jouer et discuter.',
    micDeniedHint: 'Micro refusé — autorise le micro dans ton navigateur pour parler.',
    micPermissionDenied: 'Accès micro refusé',
    audioAndMicTitle: 'Audio & Micro',
    audioGameSounds: 'Sons du jeu',
    audioVoiceVolume: 'Volume vocal',
    audioMicrophone: 'Microphone',
    audioMicTest: 'Test micro',
    audioStatusConnected: 'Connecté',
    audioStatusReconnecting: 'Reconnexion…',
    audioStatusMicOff: 'Micro coupé',
    audioRefreshBtn: "Actualiser l'audio",
    audioDefaultMic: 'Micro par défaut',
    syncingMatch: 'Synchronisation de la partie…',
    micStatusActive: 'Micro : Actif',
    micStatusMuted: 'Micro : Coupé',
    micStatusDenied: 'Micro : Refusé',
    voicePeersConnected: 'Vocal : {connected}/{total} connecté(s)',
    reconnectVoiceBtn: 'Reconnecter le vocal',
    soloWelcomeChat: 'Prêt pour une partie de Parcheesi, Monopoly ou MIRAGE ?',
    chatTitle: 'Chat en direct',
    chatEmpty: 'Dis bonjour ou envoie une réaction !',
    chatPlaceholder: 'Écrire un message…',
    chatSendBtn: 'Envoyer',
    chatToggleLabel: 'Chat',
    chatOpenAria: 'Ouvrir le chat',
    chatCloseAria: 'Fermer le chat',
    chatDragAria: 'Déplacer la bulle de chat ou appuyer pour ouvrir',
    reactionThrowPrompt: 'Envoyer à',
    reactionTapToThrowAria: 'Envoyer une réaction à',
    reactionCooldownHint: 'Attends un instant…',
    reactionSfxMuteAria: 'Couper les sons de réaction',
    reactionSfxUnmuteAria: 'Activer les sons de réaction',
    reactionSoundboardLabel: 'Sons',
    reactionTomatoSplatPop: 'SPLATCH ! 🍅💦',
    throwableRose: 'Rose',
    throwableConfetti: 'Confettis',
    throwablePillow: 'Oreiller',
    throwableCrown: 'Couronne',
    throwableTomato: 'Tomate',
    sfxDrumroll: 'Tambour',
    sfxTrombone: 'Échec',
    sfxApplause: 'Bravo',
    sfxChaching: 'Jackpot',
    sfxEvillaugh: 'Rire maléfique',
    toolbarAiShort: 'IA',
    toolbarAiMode: 'Mode IA',
    toolbarLivePrefix: 'Salon •',
    toolbarLanguageLabel: 'Langue',
    toolbarSfxLabel: 'Effets sonores',
    toolbarSettingsLabel: 'Paramètres',
    rulesShort: 'Règles',
    tradeShort: 'Échange',
    sfxOn: 'Activé',
    sfxOff: 'Coupé',
    parcheesiRollBtn: 'Lancer les dés',
    parcheesiRollingBtn: 'Lancer…',
    parcheesiChoosePawn: 'Choisis un pion',
    parcheesiWaitingTurn: 'Tour de',
    parcheesiYourTurn: 'À toi de jouer !',
    parcheesiBonusReady: 'Bonus disponible',
    parcheesiNoLegalMovesPassing: 'Aucun coup possible — tour suivant',
    parcheesiNoLegalMovesBonus: 'Bonus impossible — suite du tour',
    parcheesiWinnerTitle: 'Victoire Parcheesi !',
    parcheesiPlayAgain: 'Rejouer',
    parcheesiRulesTitle: 'Règles de Parcheesi',
    parcheesiRulesSubtitle: 'Les bases essentielles pour dominer le plateau.',
    parcheesiRulesGoalTitle: 'Objectif',
    parcheesiRulesGoalBody: 'Fais entrer tes 4 pions dans le triangle central sur un compte exact.',
    parcheesiRulesExitTitle: 'Sortie sur 5',
    parcheesiRulesExitBody: 'Un 5 (ou deux dés totalisant 5) fait sortir un pion de ta base.',
    parcheesiRulesBonusTitle: 'Captures +20 & Arrivée +10',
    parcheesiRulesBonusBody: 'Capturer un pion adverse offre +20 cases. Entrer un pion au centre offre +10 cases.',
    parcheesiRulesSafeTitle: 'Cases Étoiles & Barrages',
    parcheesiRulesSafeBody: 'Les cases grises étoilées protègent des captures. Deux pions de même couleur forment un barrage infranchissable.',
    parcheesiRulesDoublesTitle: 'Doubles & Relance',
    parcheesiRulesDoublesBody: 'Un double offre une relance, mais 3 doubles de suite annulent le tour.',
    parcheesiGotItBtn: 'Compris !',
    monoPropertiesBtn: 'Mes propriétés',
    monoRollBtn: 'Lancer les dés',
    monoRollingBtn: 'Lancer…',
    monoEndTurnBtn: 'Terminer le tour',
    monoBuyBtn: 'Acheter',
    monoAuctionBtn: 'Enchères',
    monoPayFineBtn: 'Payer 50 $',
    monoUseJailCardBtn: 'Carte Libération',
    monoPayDebtBtn: 'Payer la dette',
    monoBankruptBtn: 'Déclarer faillite',
    monoBankruptBadge: 'Faillite',
    monoInJailBadge: 'Prison',
    monoYourTurn: 'À toi de jouer',
    monoWaitingFor: 'Tour de',
    monoWinnerTitle: 'Victoire Monopoly !',
    monoPlayAgain: 'Nouvelle partie',
    monoDeedTitle: 'Titre de Propriété',
    monoRentBase: 'Loyer terrain nu',
    monoRentMonopoly: 'Groupe complet (×2)',
    monoRentHouse1: 'Avec 1 maison',
    monoRentHouse2: 'Avec 2 maisons',
    monoRentHouse3: 'Avec 3 maisons',
    monoRentHouse4: 'Avec 4 maisons',
    monoRentHotel: 'Avec 1 Hôtel',
    monoHouseCostLabel: 'Prix d’une maison',
    monoMortgageValueLabel: 'Valeur hypothèque',
    monoUnmortgageCostLabel: 'Lever l’hypothèque',
    monoMortgagedStamp: 'HYPOTHÉQUÉ',
    monoBuildHouseBtn: 'Construire maison',
    monoBuildHotelBtn: 'Construire Hôtel',
    monoSellHouseBtn: 'Vendre maison',
    monoMortgageBtn: 'Hypothéquer',
    monoUnmortgageBtn: 'Lever hypothèque',
    monoOwnerLabel: 'Propriétaire',
    monoUnownedLabel: 'Disponible à la banque',
    monoMyPropertiesTitle: 'Mes propriétés',
    monoNoPropertiesYet: 'Aucune propriété pour le moment.',
    monoCashLabel: 'Solde',
    monoNetWorthLabel: 'Patrimoine',
    monoJailCardsLabel: 'Cartes Prison',
    monoAuctionTitle: 'Enchère en cours',
    monoCurrentBidLabel: 'Enchère actuelle',
    monoHighestBidderLabel: 'Meilleur enchérisseur',
    monoNoBidsYet: 'Aucune mise',
    monoYourBidTurn: 'À toi d’enchérir',
    monoWaitingBidder: 'En attente de',
    monoBidBtn: 'Miser',
    monoPassBtn: 'Passer',
    monoPassedBadge: 'Passé',
    monoTradeTitle: 'Proposer un échange',
    monoTradeWithLabel: 'Échanger avec',
    monoTradeYouOffer: 'Tu proposes',
    monoTradeYouRequest: 'Tu demandes',
    monoTradeSendBtn: 'Envoyer l’offre',
    monoTradeAcceptBtn: 'Accepter',
    monoTradeDeclineBtn: 'Refuser',
    monoTradeCounterBtn: 'Contre-offre',
    monoTradeIncomingTitle: 'Offre d’échange reçue',
    monoTradeWaitingResponse: 'En attente de réponse…',
    monoTradeNoTradeableProps: 'Aucune propriété échangeable',
    monoChanceLabel: 'Chance',
    monoChestLabel: 'Caisse de Communauté',
    monoCardContinueBtn: 'Continuer',
    monoRulesTitle: 'Guide des règles — Monopoly',
    monoRulesSubtitle: 'Les règles officielles pour bâtir ton empire.',
    monoRulesBasicsTitle: 'Départ & Salaire',
    monoRulesBasicsBody: 'Chaque joueur démarre sur Départ avec 1 500 $. Passer par Départ rapporte 200 $.',
    monoRulesBuyTitle: 'Achats & Enchères',
    monoRulesBuyBody: 'Si tu refuses d’acheter un terrain libre, il passe immédiatement aux enchères ouvertes à tous.',
    monoRulesBuildTitle: 'Maisons & Hôtels',
    monoRulesBuildBody: 'Possède toutes les rues d’une couleur pour doubler les loyers et construire uniformément jusqu’à l’hôtel.',
    monoRulesJailTitle: 'Prison',
    monoRulesJailBody: 'Sors en faisant un double, en payant 50 $ ou avec une carte Libéré de Prison.',
    monoRulesBankruptcyTitle: 'Faillite & Victoire',
    monoRulesBankruptcyBody: 'Un joueur incapable de payer sa dette est éliminé. Le dernier joueur solvable remporte la partie !',
    monoDebtBannerTitle: 'Fonds requis',
    monoDebtBannerHint: 'Hypothèque ou vends des maisons pour régler ta dette.',
    monoRailroadRent1: '1 gare possédée',
    monoRailroadRent2: '2 gares possédées',
    monoRailroadRent3: '3 gares possédées',
    monoRailroadRent4: '4 gares possédées',
    monoUtilityDesc1: '1 compagnie : 4 × la somme des dés.',
    monoUtilityDesc2: '2 compagnies : 10 × la somme des dés.',
    roomMenuMirageBadge: 'BLUFF VOCAL · 2–4J',
    roomMenuMirageTitle: 'KEDBA : Mirage',
    roomMenuMirageDesc: 'Pose 1 à 3 reliques face cachée, bluffe au micro et démasque les menteurs avec KEDBA !',
    roomMenuMiragePlayBtn: 'Lancer KEDBA : Mirage',
    roomMenuPlayersBadge: '2–4 Joueurs',
    chooseYourMask: 'Choisis ton Personnage',
    mirageMaskFalcon: 'Ziko le Fennec',
    mirageMaskCobra: 'Mimi le Chat',
    mirageMaskLion: 'Simba le Lion',
    mirageMaskPhoenix: 'Bobo le Hibou',
    mirageMaskFalconSub: 'Malin Bluffeur',
    mirageMaskCobraSub: 'Douce Ruse',
    mirageMaskLionSub: 'Audacieux',
    mirageMaskPhoenixSub: 'Fin Détective',
    mirageRelicSun: 'Soleil d’Or',
    mirageRelicMoon: 'Lune d’Argent',
    mirageRelicStar: 'Étoile Émeraude',
    mirageRelicCrown: 'Couronne Royale',
    mirageWildcardTag: 'Joker',
    mirageTargetLabel: 'Relique cible',
    mirageRoundLabel: 'Manche',
    mirageYourTurn: 'À toi de jouer',
    mirageSelectCardsHint: 'Choisis 1 à 3 cartes à poser face cachée',
    mirageMustCallKedbaHint: 'Dernier duel : crie KEDBA ! pour révéler',
    mirageWaitingTurn: 'Au tour de',
    miragePlayBtn: 'POSER',
    mirageKedbaBtn: 'KEDBA !',
    mirageTablePotLabel: 'Pile centrale',
    mirageTableEmptyHint: 'Ouvre la manche en posant 1 à 3 reliques',
    mirageRoundIntroTitle: 'Nouvelle Manche',
    mirageRoundIntroSub: 'Déclare uniquement cette relique… ou bluffe !',
    mirageAccusedBy: 'accuse',
    mirageOutcomeKedba: 'KEDBA DÉMASQUÉE !',
    mirageOutcomeTruth: 'C’ÉTAIT LA VÉRITÉ !',
    mirageSealShattered: 'Sceau brisé !',
    mirageEliminatedBadge: 'Éliminé',
    mirageSafeBadge: 'Main vide',
    mirageSealsLeft: 'sceaux',
    mirageSyncingTable: 'Synchronisation de la table royale…',
    mirageWinnerTitle: 'Maître du Bluff !',
    mirageWinnerSubtitle: 'Dernier survivant à la table KEDBA : Mirage !',
    miragePlayAgain: 'Rejouer',
    mirageRulesTitle: 'Règles de KEDBA : Mirage',
    mirageRulesSubtitle: 'Bluff vocal, poker face et retournements en 3 étapes.',
    mirageRulesStep1Title: '1. La Relique de la Manche',
    mirageRulesStep1Body: 'Chaque manche révèle une Relique cible (Soleil d’Or, Lune d’Argent ou Étoile Émeraude). Le deck compte 20 cartes dont 2 Couronnes Royales qui servent de Joker universel.',
    mirageRulesStep2Title: '2. Pose & Bluffe au Micro',
    mirageRulesStep2Body: 'À ton tour, sélectionne 1 à 3 cartes et pose-les face cachée en affirmant qu’elles correspondent à la relique cible. Convaincs la table grâce au vocal en direct !',
    mirageRulesStep3Title: '3. Crie KEDBA ! & Brise les Sceaux',
    mirageRulesStep3Body: 'Si tu soupçonnes un mensonge, appuie sur KEDBA ! avant de jouer. Les cartes se retournent en 3D : un seul intrus brise un Sceau du bluffeur, sinon c’est l’accusateur qui perd un Sceau. À 0 Sceau, c’est l’élimination !',
    mirageGotItBtn: 'À table !',
    roomMenuPoolBadge: 'BILLARD 3D · 60 FPS',
    roomMenuPoolTitle: 'Billard 8-Ball',
    roomMenuPoolDesc: 'Table bois & feutre pastel, effets de bille blanche, guide de visée au choix et vraies règles 8-Ball.',
    roomMenuPoolPlayBtn: 'Lancer Billard 8-Ball',
    roomMenuPoolPlayersBadge: '2 Joueurs',
    poolGuideLabel: 'Guide de visée',
    poolGuideOn: 'Activé',
    poolGuideOff: 'Désactivé',
    poolGuideBadgeOn: 'Guide : ON',
    poolGuideBadgeOff: 'Guide : OFF',
    readyActiveBtn: 'Prêt',
    readyWaitingBtn: 'En attente…',
    readyProgressBanner: 'Prêts : {ready}/{total} — Tous les joueurs doivent cliquer sur Prêt',
    readyAllReadyBadge: 'Prêts : {ready}/{total} — Tous les joueurs sont prêts !',
    offlineBadge: 'Hors ligne',
    poolAimMutualLabel: 'Flèche de précision (accord des 2 joueurs)',
    poolAimMutualOnHint: 'Activée',
    poolAimMutualOffHint: 'Désactivée sans accord',
    hostFailoverPromotedToast: '{name} est désormais l\'hôte par intérim',
    hostFailoverRestoredToast: '{name} a repris le contrôle de la salle',
    authSignInPill: 'Connexion',
    authModalTitle: 'Compte TITRITGames',
    authModalSubtitle: 'Synchronise tes pièces, cartes débloquées et stats sur tous tes appareils.',
    authContinueGoogle: 'Continuer avec Google',
    authTabSignIn: 'Connexion',
    authTabSignUp: 'Créer un compte',
    authPseudoLabel: 'Pseudo',
    authPseudoPlaceholder: 'Ex : Youssef, Salma…',
    authEmailLabel: 'Email',
    authEmailPlaceholder: 'vous@exemple.com',
    authPasswordLabel: 'Mot de passe',
    authPasswordPlaceholder: '6 caractères minimum',
    authShowPasswordAria: 'Afficher le mot de passe',
    authHidePasswordAria: 'Masquer le mot de passe',
    authForgotPasswordLink: 'Mot de passe oublié ?',
    authResetTitle: 'Réinitialiser le mot de passe',
    authResetSubtitle: 'Entre ton adresse email pour recevoir un lien de réinitialisation.',
    authResetSendBtn: 'Envoyer le lien',
    authResetSentSuccess: 'Lien envoyé ! Vérifie ta boîte de réception (et tes spams).',
    authBackToSignIn: 'Retour à la connexion',
    authSignInSubmitBtn: 'Se connecter',
    authSignUpSubmitBtn: 'Créer mon compte',
    authContinueGuestBtn: 'Continuer en tant qu\'invité →',
    authSyncBenefitNote: 'Tes pièces et progrès locaux sont fusionnés automatiquement.',
    authErrInvalidCredential: 'Email ou mot de passe incorrect.',
    authErrEmailInUse: 'Cet email est déjà utilisé. Connecte-toi ou essaie un autre email.',
    authErrWeakPassword: 'Le mot de passe doit contenir au moins 6 caractères.',
    authErrInvalidEmail: 'Adresse email invalide. Vérifie le format.',
    authErrPopupClosed: 'Fenêtre de connexion fermée avant la fin.',
    authErrPopupBlocked: 'Popup bloquée par le navigateur. Redirection en cours…',
    authErrProviderDisabled: 'Ce mode de connexion n\'est pas encore activé dans Firebase Console (Authentication → Sign-in method).',
    authErrNetwork: 'Connexion réseau instable. Vérifie Internet et réessaie.',
    authErrTooManyRequests: 'Trop de tentatives. Patiente un instant puis réessaie.',
    authErrUnauthorizedDomain: 'Ce domaine doit être autorisé dans Firebase Console → Authentication → Settings.',
    authErrGeneric: 'Connexion impossible pour le moment. Réessaie ou joue en invité.',
    authErrPseudoRequired: 'Choisis un pseudo (2 caractères minimum).',
    profileTitle: 'Mon Profil',
    profileProviderGoogle: 'Compte Google',
    profileProviderEmail: 'Compte Email',
    profileProviderGuest: 'Mode Invité',
    profileCloudSynced: 'Synchronisé Cloud',
    profileLocalOnly: 'Local sur cet appareil',
    profilePseudoSaveBtn: 'Enregistrer',
    profilePseudoSavedToast: 'Pseudo mis à jour !',
    profileCoinsLabel: 'Pièces synchronisées',
    profileStatsPlayed: 'Parties',
    profileStatsWins: 'Victoires',
    profileStatsPoints: 'Points',
    profileUnlocksTitle: 'Progression & Collection',
    profileKitchenMapsLabel: 'La Cuisine en Feu',
    profileHeistMapsLabel: 'La Galère',
    profilePoolCuesLabel: 'Queues de Billard',
    profileUpgradeAccountBtn: 'Sauvegarder mon compte (Google / Email)',
    profileUpgradeAccountHint: 'Garde tes pièces, tes cartes et ton pseudo sur téléphone et PC.',
    profileSignOutBtn: 'Déconnexion',
    profileSignOutConfirmTitle: 'Se déconnecter de ce compte ?',
    profileSignOutConfirmYes: 'Oui, déconnecter',
    profileSignOutConfirmCancel: 'Annuler',
    profileSignOutDisabledInMatch: 'Termine ou quitte la partie en cours avant de te déconnecter.',
    profileSignedInToast: 'Compte connecté et synchronisé !',
    profileSignedOutToast: 'Tu es maintenant en mode invité.',
    poolSkinLabel: 'Table & Queue',
    poolSkinClassic: 'Classique',
    poolSkinGirly: 'Girly',
    poolSkinGolden: 'Doré',
    poolSolids: 'Pleines',
    poolStripes: 'Rayées',
    poolOpenTable: 'Table ouverte',
    poolEightBallShot: 'Coup de la 8 !',
    poolBallInHand: 'Bille en main',
    poolBallInHandHint: 'Glisse la bille blanche puis valide',
    poolPlaceConfirm: 'Placer la balle ici',
    poolPlaceInvalid: 'Position bloquée',
    poolFoul: 'Faute',
    poolScratch: 'Faute — bille blanche empochée !',
    poolFoulNoHit: 'Faute — aucune bille touchée !',
    poolFoulWrongBall: 'Faute — mauvaise bille touchée !',
    poolFoulNoRail: 'Faute — aucune bande touchée !',
    poolFoulIllegalBreak: 'Faute — casse invalide !',
    poolEightRespot: 'Bille 8 replacée — à toi de rejouer !',
    poolYourTurn: 'À toi de jouer',
    poolBreakShot: 'Casse d’ouverture !',
    poolWaitingTurn: 'Tour de',
    poolSpinTitle: 'Effet bille blanche',
    poolSpinReset: 'Centrer',
    poolSpinAria: 'Régler l’effet de la bille blanche',
    poolPowerPullHint: 'Tire pour doser',
    poolFineAimLeftAria: 'Visée fine gauche',
    poolFineAimRightAria: 'Visée fine droite',
    poolFullscreenEnter: 'Plein écran',
    poolFullscreenExit: 'Quitter le plein écran',
    poolCueSelectorBtn: 'Queues',
    poolCueSelectorTitle: 'Choisir votre Queue',
    poolCueSelectorSubtitle: 'Changez de queue à tout moment sans interrompre la partie',
    landscapeEnterRotate: 'Mode Paysage Grand Écran',
    landscapeExitRotate: 'Quitter le mode Paysage',
    poolSpectatorBadge: 'Mode spectateur en direct',
    poolSwapPlayersBtn: 'Changer les joueurs',
    poolRematchBtn: 'Revanche',
    poolWinTitle: 'Victoire 8-Ball !',
    poolWinSubEight: 'Bille 8 empochée avec maîtrise !',
    poolWinSubEarlyEight: 'L’adversaire a empoché la 8 trop tôt !',
    poolWinSubScratchEight: 'Faute adverse sur la bille 8 !',
    poolWinSubWrongPocketEight: 'L’adversaire a empoché la 8 dans la mauvaise poche !',
    poolShotClockLabel: 'Chrono 30s',
    poolShotClockOn: 'Activé',
    poolShotClockOff: 'Désactivé',
    poolCallPocketLabel: 'Poche bille 8',
    poolCallPocketPrompt: 'Choisis une poche pour la bille 8',
    poolCallPocketSelected: 'Poche choisie — prêt à tirer',
    poolTimeFoul: 'Temps écoulé !',
    poolBadgeStreak: 'Série',
    poolBadgeBank: 'Coup de bande',
    poolBadgeCombo: 'Coup combiné',
    poolBadgeRunOut: 'Table nettoyée !',
    poolStatAccuracy: 'Précision',
    poolStatBestStreak: 'Meilleure série',
    poolStatFouls: 'Fautes',
    poolNextChallengerBtn: 'Défi suivant (Gagnant reste)',
    poolQueueNextUp: 'À suivre',
    poolPowerCancelHint: 'Annuler',
    poolRulesTitle: 'Règles du Billard 8-Ball',
    poolRulesSubtitle: 'Précision, effets et stratégie : vide ton groupe puis empoche la 8.',
    poolRulesStep1Title: '1. Casse & Choix du groupe',
    poolRulesStep1Body: 'Après la casse, la table reste ouverte. Le premier joueur qui empoche légalement une bille Pleine (1–7) ou Rayée (9–15) verrouille son groupe.',
    poolRulesStep2Title: '2. Enchaînement & Fautes',
    poolRulesStep2Body: 'Empoche une de tes billes pour rejouer. Empocher la blanche, toucher la mauvaise bille en premier ou ne toucher aucune bande donne « Bille en main » à l’adversaire.',
    poolRulesStep3Title: '3. Victoire sur la Bille 8',
    poolRulesStep3Body: 'Une fois tes 7 billes empochées, empoche proprement la 8 pour gagner ! L’empocher trop tôt ou faire faute en même temps fait perdre immédiatement.',
    roomMenuHez2Badge: 'Carta Marocaine · 40 Cartes',
    roomMenuHez2Title: 'Hez 2',
    roomMenuHez2Desc: 'Le jeu de cartes marocain emblématique : 7 (+2 cumulable), 6 (+1), 2 (passe-tour), 11 (changer la couleur) et podium complet jusqu’à 4 joueurs !',
    roomMenuHez2PlayBtn: 'Lancer Hez 2',
    hez2ShortTitle: 'Hez 2',
    hez2YourTurnPrompt: 'À toi de jouer ! Pose une carte ou pioche.',
    hez2WaitingTurn: 'Tour de',
    hez2NoPlayableTapDraw: 'Aucune carte jouable — touche la pioche (+1).',
    hez2UnderAttack7Prompt: 'Attaque +{n} ! Pose un 7 pour cumuler ou pioche.',
    hez2UnderAttack6Prompt: 'Attaque +{n} ! Pose un 6 pour cumuler ou pioche.',
    hez2DrawAction: 'Piocher',
    hez2WishBadge: 'Changer la couleur',
    hez2ChooseSuitTitle: 'Choisis la nouvelle couleur',
    hez2ChooseSuitHeader: 'Choisis la couleur',
    hez2ChooseSuitSubtitle: 'Le joueur suivant devra suivre cette famille.',
    hez2ChoosingSuitWait: 'choisit la couleur…',
    hez2WishedSuitLabel: 'Couleur demandée',
    hez2TablePotLabel: 'Cagnotte',
    hez2YourTurnShort: 'À ton tour',
    hez2OtherTurnShort: 'Tour de {name}',
    hez2StakeLocked: 'Mise validée',
    hez2CoinsWon: 'Pièces gagnées',
    hez2WatchingOthersLive: 'Tu regardes la suite de la manche en direct !',
    hez2YourHandAria: 'Ta main de cartes',
    hez2RoundOverTitle: 'Podium de la manche !',
    hez2RoundOverSubtitle: 'Classement officiel de la table Hez 2.',
    hez2RematchBtn: 'Revanche',
    hez2RulesTitle: 'Règles de Hez 2',
    hez2RulesSubtitle: 'Carta marocaine à 40 cartes : vide ta main en premier !',
    hez2RuleGoalTitle: 'Comment jouer',
    hez2RuleGoalBody: '4 cartes chacun au départ. Joue une carte de la même couleur ou du même chiffre, sinon pioche 1 carte et passe ton tour. Tu peux finir sur n’importe quelle carte légale.',
    hez2Rule7Title: '7 — Hez 2 (+2 cumulable)',
    hez2Rule7Body: 'Force le joueur suivant à piocher 2 cartes et passer son tour, sauf s’il cumule un autre 7 ou un 6 de la même couleur (+3, +4, +5…).',
    hez2Rule6Title: '6 — Hez 1 (+1 cumulable)',
    hez2Rule6Body: 'Force le joueur suivant à piocher 1 carte et passer son tour, sauf s’il cumule un autre 6 ou un 7 de la même couleur (+2, +3, +4…).',
    hez2Rule2Title: '2 — Passe-tour',
    hez2Rule2Body: 'Saute le tour du joueur suivant (sans blocage). Lorsqu’il ne reste que 2 joueurs actifs, tu rejoues immédiatement !',
    hez2Rule11Title: '11 — Changement de couleur',
    hez2Rule11Body: 'Jouable sur n’importe quel tour normal (pas sous attaque +2/+1) pour choisir la couleur active : Dheb, Kbas, Sif ou Zrawet.',
    hez2RulePodiumTitle: 'Podium à 3–4 joueurs',
    hez2RulePodiumBody: 'Quand un joueur vide sa main, il monte sur le podium (1er, 2e, 3e) et sa dernière carte spéciale s’applique encore pendant que les autres continuent jusqu’au dernier joueur !',
    casinoWalletLabel: 'Portefeuille',
    casinoCoinsUnit: 'pièces',
    casinoFreeRefillBtn: '+100 Gratuit',
    casinoClaimingRefillBtn: 'Validation +100…',
    casinoRefillToast: '+100 Pièces ajoutées !',
    casinoRefillAvailableIn: 'Disponible dans',
    casinoStakeTitle: 'Mise VIP de la partie',
    casinoStakeSubtitle: 'Choisis tes jetons avant de lancer. Le gagnant remporte la cagnotte !',
    casinoStakeHostOnly: 'Mise choisie par l’hôte',
    casinoStakeFreeLabel: 'Amical',
    casinoStakeFreeShort: 'Gratuit',
    casinoPotLabel: 'Cagnotte',
    casinoProjectedPot: 'Cagnotte en jeu',
    casinoEntryBetLabel: 'Mise',
    casinoInsufficientShort: 'Solde insuffisant',
    casinoAnteBanner: 'Cagnotte verrouillée',
    casinoWinBannerTitle: 'Cagnotte remportée !',
    casinoPodiumSplitHint: '75 % au 1er · 25 % au 2e en podium 3–4J',
    casinoFriendlyTag: 'Match amical (0 pièce)',
    pwaBannerTitle: 'Installer TitritGames',
    pwaBannerSub: 'Joue en plein écran comme une vraie application.',
    pwaInstallBtn: 'Installer l’app',
    pwaIosPillBtn: 'Ajouter à l’écran d’accueil',
    pwaIosGuideTitle: 'Installer sur iPhone en 5 secondes',
    pwaIosStep1: 'Touche le bouton Partager dans la barre Safari.',
    pwaIosStep2: 'Choisis « Sur l’écran d’accueil ».',
    pwaDismissAria: 'Masquer la bannière d’installation',
    inviteReadyBadge: 'Invitation prête pour le salon',
    inviteReadyHint: 'Saisis ton prénom (ou laisse vide) puis appuie sur Rejoindre.',
    shareInviteBtn: 'Partager le lien',
    shareInviteText: 'Rejoins ma partie sur TitritGames ! Code du salon :',
    toastInviteShared: 'Invitation partagée !',
    errorBoundaryTitle: 'Oups, une erreur est survenue',
    errorBoundarySub: 'Ton salon, ton micro et le chat restent connectés.',
    reconnectingTitle: 'Reconnexion au salon en cours…',
    adSponsored: 'Publicité',
    chooseYourDice: 'Choisis tes dés',
    chooseYourCue: 'Choisis ta queue',
    startMatchBtn: 'Lancer la partie',
    readyBtn: 'Prêt',
    playBreakBtn: 'Jouer & Casser',
    overallTab: 'Général',
    winRateLabel: 'Taux de victoire',
    waitingEllipsis: 'En attente…',
    copyCodeTitle: 'Copier le code',
    rankingBtnLabel: 'Classement',
    scoreboardTitle: 'Classement du Salon',
    scoreboardPointsUnit: 'pts',
    scoreboardEmptyTitle: 'Aucun match terminé',
    scoreboardEmptyHint: 'Termine une partie pour illuminer le podium royal !',
    scoreboardResetBtn: 'Réinitialiser',
    scoreboardResetConfirmBtn: 'Confirmer la remise à zéro',
    scoreboardResetCancelBtn: 'Annuler',
    scoreboardBreakdownTitle: 'Détail des 5 jeux',
    scoreboardWinsShort: 'V',
    lobbyStartGameBtn: 'Lancer le jeu',
    lobbySoloBadge: 'Mode Solo IA',
    lobbyPlayersRange2to4: '2–4J',
    lobbyPlayersRange1v1: '1v1',
    lobbyGameShortHez2: 'Hez 2',
    lobbyGameShortPool: '8-Ball',
    lobbyGameShortParcheesi: 'Parcheesi',
    lobbyGameShortMonopoly: 'Monopoly',
    lobbyGameShortMirage: 'KEDBA : Mirage',
    cueClassicLabel: 'Noyer & Turquoise',
    cueGirlyLabel: 'Rose & Nacre',
    cueGoldenLabel: 'Ébène & Or 24K',
    cueClassicSub: 'Équilibre classique',
    cueGirlySub: 'Finition perlée',
    cueGoldenSub: 'Édition Prestige',
    diceGearSavedHint: 'Style enregistré pour tes prochaines parties',
    preMatchGuestHint: 'En attente que l’hôte lance le coup d’envoi…',
    selectedBadge: 'Sélectionné',
    tableStakesLabel: 'Mise de table',
    lobbyPotShort: 'Pot',
    bannerTagHez2: 'Carta · Classique',
    bannerTagPool: 'Physique 120Hz',
    bannerTagParcheesi: 'Plateau · Dés',
    bannerTagMonopoly: 'Empire · Enchères',
    bannerTagMirage: 'Bluff Vocal · Cartes',
    bannerTagImpostor: 'Intrus Vocal · 3D',
    lobbyPlayersRange3to4Voice: '3–4J · Vocal',
    lobbyGameShortImpostor: 'Wahed fihum Tenaz',
    lobbyShortLabel: 'Salon',
    rulesBtn: 'Règles',
    close: 'Fermer',
    gotIt: 'C’est compris !',
    youShort: 'Toi',
    unmuteMic: 'Activer le micro',
    muteMic: 'Couper le micro',
    playAgain: 'Rejouer',
    impostorTitleShort: 'Wahed fihum Tenaz',
    impostorPreMatchTitle: 'Wahed fihum Tenaz · Personnage & Mode',
    impostorModeLabel: 'Mode de jeu',
    impostorModeBarra: 'Imposteur (Barra Salfa)',
    impostorModeBarraSub: 'L’imposteur n’a aucun mot et doit bluffer !',
    impostorModeUndercover: 'L’Intrus (Undercover)',
    impostorModeUndercoverSub: 'L’intrus reçoit un mot piège très proche !',
    impostorCategoryLabel: 'Catégorie secrète',
    impostorSyncingStage: 'Synchronisation de la scène…',
    impostorPhaseRoleReveal: 'Mot Secret',
    impostorPhaseClueRound: 'Tour d’Indices',
    impostorPhaseDebate: 'Débat Vocal',
    impostorPhaseVoting: 'Vote Secret',
    impostorPhaseReveal: 'Révélation !',
    impostorPhaseLastChance: 'Dernière Chance !',
    impostorGameOverTitle: 'Fin de manche',
    impostorRoleRevealHint: 'Maintiens la carte pour découvrir ton rôle en secret !',
    impostorHoldToPeek: 'MAINTIENS POUR VOIR',
    impostorReleaseToHide: 'Relâche pour cacher',
    impostorYouAreImpostor: 'TU ES L’IMPOSTEUR !',
    impostorImpostorTip: 'Écoute les indices et fonds-toi dans le décor !',
    impostorSecretWordLabel: 'Ton mot secret',
    impostorIntruderWordLabel: 'Mot de l’Intrus',
    impostorCrewTip: 'Donne un indice malin sans trop en dire !',
    impostorKeepSecretNote: 'Ne montre jamais ton écran !',
    impostorReadyBtn: 'C’est bon, je suis prêt !',
    impostorWaitingReady: 'Prêt ! En attente…',
    impostorGivesClueBanner: 'donne son indice…',
    impostorDebateBanner: 'Débattez au micro ! Qui paraît louche ?',
    impostorVotingBanner: 'Votez contre le suspect !',
    impostorTieVoteBanner: 'Égalité ! Personne n’est démasqué…',
    impostorExposedBanner: 'DÉMASQUÉ ! C’était bien l’Imposteur !',
    impostorInnocentBlamedBanner: 'Oups ! C’était un innocent…',
    impostorVotedStamp: 'VOTÉ ✓',
    impostorStampExposed: 'DÉMASQUÉ !',
    impostorStampInnocent: 'INNOCENT !',
    impostorTapToVote: 'Touche pour voter',
    impostorLastChanceSelfPrompt: 'Devine le mot secret pour voler la victoire !',
    impostorLastChanceWatchPrompt: 'tente de deviner le mot secret…',
    impostorCrewWinsTitle: 'VICTOIRE DE L’ÉQUIPE !',
    impostorImpostorWinsTitle: 'L’IMPOSTEUR GAGNE !',
    impostorWasImpostorLabel: 'L’Imposteur était',
    impostorWasIntruderLabel: 'L’Intrus était',
    impostorReasonGuessedWord: 'Incroyable ! L’Imposteur a deviné le mot secret !',
    impostorReasonFailedGuess: 'Raté ! L’Imposteur a échoué à la Dernière Chance.',
    impostorReasonCaughtUndercover: 'Bien joué ! L’Intrus a été démasqué.',
    impostorReasonSurvivedTie: 'Vote à égalité : l’Imposteur s’en sort !',
    impostorReasonSurvivedVote: 'Un innocent a été accusé à tort !',
    impostorPeekMiniBtn: 'Mon mot',
    impostorClueInputPlaceholder: 'Indice optionnel (ou parle au micro)…',
    impostorDoneNextBtn: 'Suivant',
    impostorListenCloselyHint: 'Écoute attentivement chaque indice au micro…',
    impostorVoteNowBtn: 'Voter',
    impostorVoteLockedHint: 'Vote enregistré ! Tu peux changer avant la fin.',
    impostorTapCharacterHint: 'Touche un personnage pour voter en secret.',
    impostorDrumrollHint: 'Roulement de tambour… qui va tomber le masque ?',
    impostorLastChanceFooterHint: 'Suspense total ! Un seul essai pour voler le pot…',
    impostorRulesTitle: 'Règles · Wahed fihum Tenaz',
    impostorRulesSubtitle: '3 à 4 joueurs · Déduction Vocale',
    impostorRuleStep1Title: '1. Découvre ton mot secret',
    impostorRuleStep1Desc: 'Maintiens ta carte pour voir le mot. En mode Barra Salfa, l’Imposteur n’a aucun mot ; en mode L’Intrus, il reçoit un mot piège très proche !',
    impostorRuleStep2Title: '2. 2 tours d’indices au micro',
    impostorRuleStep2Desc: 'Chacun son tour sous le projecteur, donne un indice subtil à la voix (ou à l’écrit) sans jamais dévoiler le mot.',
    impostorRuleStep3Title: '3. Débat & Vote secret',
    impostorRuleStep3Desc: 'Débattez, lancez des tampons comiques et votez secrètement pour démasquer le joueur le plus suspect.',
    impostorRuleStep4Title: '4. Dernière Chance & Pot VIP',
    impostorRuleStep4Desc: 'Si l’Imposteur est démasqué en Barra Salfa, il a 12s pour deviner le mot parmi 6 choix et voler tout le pot ! Sinon l’équipe se partage le pot.',
    lobbyGameShortOneBody: 'La Galère',
    bannerTagOneBody: '2–3J • Coop 3D',
    lobbyPlayersRange2to3Coop: '2–3J',
    lobbyGameShortKitchen: 'La Cuisine en Feu',
    bannerTagKitchen: '1–4J • Coop 3D',
    lobbyPlayersRange1to4: '1–4J',
    kitchenTakePlaceBtn: 'Prendre/Poser',
    kitchenWorkBtn: 'Couper/Laver',
    kitchenChopLabel: 'Couper',
    kitchenWashLabel: 'Laver',
    kitchenServedCounter: 'Plats servis',
    kitchenPointsShort: 'pts',
    kitchenControlsHint: 'ZQSD · Flèches : Bouger · Espace · E : Prendre/Poser · F · Maj : Couper/Laver',
    kitchenRecipesBtnLabel: 'Recettes',
    kitchenRecipesModalTitle: 'Livre de Recettes · 8 Plats Marocains',
    kitchenRecipesModalSubtitle: 'Ingrédients, appareils et temps de cuisson',
    kitchenRecipesClose: 'Fermer',
    kitchenRecipeChopTag: 'Hacher',
    kitchenRecipeNoBurn: 'Ne brûle jamais',
    kitchenRecipeOrLabel: 'ou',
    kitchenItemPlate: 'Assiette Propre',
    kitchenItemDirtyPlate: 'Assiette Sale',
    kitchenItemChoppedSuffix: 'haché',
    kitchenItemBurntLabel: 'Brûlé',
    kitchenItemTaginePot: 'Tagine en Argile',
    kitchenItemCouscoussier: 'Couscoussier en Cuivre',
    kitchenItemTeapot: 'Berrad en Argent',
    kitchenItemExtinguisher: 'Extincteur',
    kitchenStationMajmar: 'Majmar (Tagine)',
    kitchenStationCouscous: 'Couscoussier',
    kitchenStationGriddle: 'Maqla (Msemen & Tacos)',
    kitchenStationTeaBurner: 'Réchaud Berrad',
    kitchenStationPizzaOven: 'Four à Pizza au Feu de Bois',
    kitchenStationCuttingBoard: 'Planche à Découper',
    kitchenStationServingPass: 'Passe-Plat',
    kitchenStationPlateStack: 'Assiettes Propres',
    kitchenStationDirtyReturn: 'Assiettes Sales',
    kitchenStationSink: 'Évier en Céramique',
    kitchenStationTrash: 'Poubelle',
    kitchenStationCounter: 'Plan de Travail',
    chatDropToHide: 'Glisser ici pour masquer',
    chatRestoreAria: 'Afficher le chat',
    kitchenWebglRecovering: 'Restauration 3D…',
    kitchenRulesTitle: 'Règles · La Cuisine en Feu',
    kitchenRulesSubtitle: '1 à 4 joueurs · Cuisine Marocaine 3D',
    kitchenRulesDesc1: 'Récupère les 9 ingrédients frais (Viande, Poulet, Légumes, Pâte, Menthe, Graines de Thé, Sucre, Sauces & Fromage).',
    kitchenRulesDesc2: 'Cuisine au Majmar, Couscoussier, Maqla (Msemen & Tacos), Four à Pizza au Feu de Bois ou Réchaud à Thé (Menthe + Thé + Sucre).',
    kitchenRulesDesc3: 'Passe les ingrédients sur l’îlot central et garde l’extincteur à portée de main !',
    kitchenExtinguishLabel: 'Éteindre',
    kitchenGoBanner: 'À TABLE !',
    kitchenTipShort: 'POURBOIRE',
    kitchenWrongDishToast: 'Commande non demandée !',
    kitchenFireAlertPill: 'AU FEU ! Prends l’extincteur !',
    kitchenFinal30sToast: 'DERNIÈRES 30 SECONDES !',
    kitchenEndSuccessTitle: 'SERVICE RÉUSSI !',
    kitchenEndFailTitle: 'CUISINE FERMÉE !',
    kitchenEndSubtitleSuccess: 'Les invités du Riad se sont régalés !',
    kitchenEndSubtitleFail: 'Atteins le premier palier pour décrocher une étoile !',
    kitchenStatOrdersServed: 'Plats servis',
    kitchenStatTotalScore: 'Score total',
    kitchenStatExpiredOrders: 'Commandes ratées',
    kitchenStatFiresExtinguished: 'Feux éteints',
    kitchenPlayAgainBtn: 'Rejouer',
    kitchenBackToSalonBtn: 'Retour au Salon',
    kitchenWaitingHostRematch: 'En attente de l’hôte pour rejouer…',
    kitchenSquadLabel: 'Brigade',
    kitchenCoopSyncing: 'Synchronisation de la cuisine…',
    kitchenChefFallbackPrefix: 'Chef',
    kitchenPreMatchTitle: 'Préparer le Service',
    kitchenPreMatchSub: 'Choisis ta cuisine et ton personnage Chef',
    coopFreeModeLabel: 'Mode Co-op · Gratuit',
    kitchenChefGenderTitle: 'Choisis ton personnage Chef',
    kitchenChefBoyLabel: 'Chef',
    kitchenChefGirlLabel: 'Cheffe',
    kitchenStakePayoutPreview: 'Gains par étoile : 1★ 1,15× · 2★ 1,5× · 3★ 2×',
    kitchenFreeTipPreview: 'Pourboire gratuit : 1★ +15 · 2★ +30 · 3★ +45',
    kitchenCoinRewardLabel: 'Prime du Service',
    kitchenCoinLostStakeLabel: 'Mise perdue',
    kitchenJoystickAria: 'Joystick de déplacement du chef',
    kitchenScoreboardBestScore: 'Record',
    kitchenScoreboardDishes: 'Plats',
    kitchenEndSubtitleFailPrefix: 'Atteins',
    kitchenEndSubtitleFailSuffix: 'pts pour décrocher la première étoile !',
    kitchenMapSelectorLabel: 'Cuisine',
    kitchenMapRandom: 'Aléatoire',
    kitchenMapLockedHint: '🔒 Obtiens au moins 1★ dans « {map} » pour débloquer !',
    kitchenMapRandomUnlockBadge: '2 cuisines',
    kitchenMapRandomLockedHint: '🔒 Débloque 2 cuisines pour activer le mode Aléatoire !',
    kitchenMapUnlockedBanner: '🔓 NOUVELLE CUISINE DÉBLOQUÉE : {map} !',
    kitchenAllMapsMasteredBanner: '👑 TOUTES LES CUISINES MAÎTRISÉES !',
    kitchenNextMapBtn: 'Cuisine suivante',
    oneBodyBackToSalon: 'Retour au Salon',
    oneBodyRoleEyes: 'Les Yeux',
    oneBodyRoleLegs: 'Les Jambes',
    oneBodyRoleHands: 'Les Mains',
    oneBodyCctvRec: 'REC • CAM-01',
    oneBodyEyesStatus: 'Caméra de surveillance · Guide les Jambes à la voix',
    oneBodyLegsControlsHint: 'ZQSD · Flèches · Joystick',
    oneBodyHandsNoObject: 'Aucun objet à portée — Demande aux Jambes d’avancer',
    oneBodyStationLaserBox: 'Boîtier Laser',
    oneBodyStationKeypad: 'Digicode du Coffre',
    oneBodyStationVaultLock: 'Serrure Blindée',
    oneBodyStationDiamondCase: 'Vitrine du Diamant',
    oneBodyRulesTitle: 'Règles · La Galère',
    oneBodyRulesSubtitle: '2 à 3 joueurs · Braquage Coopératif 3D',
    oneBodyRuleEyesDesc: 'Les Yeux observent tout le musée 3D depuis la caméra de surveillance pour guider le reste de l’équipe à la voix.',
    oneBodyRuleLegsDesc: 'Les Jambes déplacent l’agent à l’aveugle dans le noir total en ressentant les chocs contre les murs.',
    oneBodyRuleHandsDesc: 'Les Mains zooment automatiquement sur les terminaux et le coffre dès que l’agent s’approche à moins de 2,5 mètres.',
    oneBodyCoughBtn: 'Tousser',
    oneBodyCoughBubble: '*KOFF!*',
    oneBodyAlertsLabel: 'Alertes',
    oneBodyAlertLaser: 'Laser déclenché !',
    oneBodyAlertGuard: 'Repéré par un garde !',
    oneBodyVaultCodeLabel: 'Code Coffre',
    oneBodyObjLasers: 'Lasers',
    oneBodyObjKeypad: 'Code',
    oneBodyObjLock: 'Serrure',
    oneBodyObjDiamond: 'Diamant',
    oneBodyObjExit: 'Sortie',
    oneBodyStationSolved: 'Module piraté !',
    oneBodyWireTitle: 'Coupure des Lasers',
    oneBodyWireHint: 'Coupe les câbles dans cet ordre',
    oneBodyWireCyan: 'Cyan',
    oneBodyWireRed: 'Rouge',
    oneBodyWireAmber: 'Or',
    oneBodyWireEmerald: 'Vert',
    oneBodyKeypadTitle: 'Digicode du Coffre',
    oneBodyKeypadAskEyes: 'Code visible aux Yeux',
    oneBodyKeypadError: 'CODE ERRONÉ',
    oneBodySafeTitle: 'Coffre Mécanique',
    oneBodySafeHint: 'Aligne le cadran sur la zone lumineuse',
    oneBodySafeLockBtn: 'Verrouiller',
    oneBodyDiamondTitle: 'Découpe Laser',
    oneBodyDiamondHint: 'Trace le cercle ou maintiens le faisceau',
    oneBodyDiamondHoldBtn: 'Maintenir le Laser',
    oneBodyDiamondGrabBtn: 'Voler le Diamant',
    oneBodyVaultOpenedToast: 'Coffre ouvert !',
    oneBodyLasersOffToast: 'Lasers désactivés !',
    oneBodyDiamondStolenToast: 'Diamant volé ! Fonce à la Sortie !',
    oneBodyExtractedTitle: 'Extraction Réussie !',
    oneBodyExtractedSubtitle: 'Le Diamant est sécurisé. Braquage parfait !',
    oneBodyReplayBtn: 'Rejouer',
    oneBodySwapAutoOn: '⚡ Auto : ON',
    oneBodySwapAutoOff: '⚡ Auto : OFF',
    oneBodyShortCircuitWarnPrefix: '⚡ COURT-CIRCUIT DANS',
    oneBodyNewRolePrefix: '⚡ NOUVEAU RÔLE :',
    oneBodyVictoryTitle: 'BRAQUAGE RÉUSSI !',
    oneBodyDefeatTitle: 'TEMPS ÉCOULÉ — PIÉGÉS !',
    oneBodyGradeLabel: 'Note du Braquage',
    oneBodyStatTimeLeft: 'Temps restant',
    oneBodyStatAlerts: 'Alertes',
    oneBodyStatSwaps: 'Courts-circuits',
    oneBodyChecklistTitle: 'Progression du Braquage',
    oneBodyPlayAgainBtn: 'Rejouer',
    oneBodyObjectInRange: 'Objet à portée !',
    oneBodyWaitingForHost: "En attente de l'hôte…",
    oneBodyLeaveMatchBtn: 'Quitter',
    oneBodySyncingMission: 'Synchronisation de la mission…',
    oneBodyRoleCoPilot: 'Co-Pilote',
    oneBodyRoleEyesHands: 'Yeux + Mains',
    oneBodyModeDuo: 'DUO',
    oneBodyModeTrio: 'TRIO',
    oneBodyKeypadClear: 'EFF',
    oneBodyKeypadOk: 'OK',
    oneBodyRestoring3D: 'Restauration 3D…',
    oneBodyMapSelectorLabel: 'Carte du braquage',
    oneBodyMapRandom: 'Aléatoire',
    oneBodyMapLockedHint: '🔒 Réussis « {map} » pour débloquer cette map !',
    oneBodyMapRandomUnlockBadge: 'Débloque 2 maps',
    oneBodyMapRandomLockedHint: '🔒 Débloque 2 maps pour activer le mode Aléatoire !',
    oneBodyMapUnlockedBanner: '🔓 NOUVELLE MAP DÉBLOQUÉE : {map} !',
    oneBodyAllMapsMasteredBanner: '👑 TOUTES LES MAPS COMPLÉTÉES !',
    oneBodyNextMapBtn: 'Map suivante →',
    oneBodyPreMatchTitle: 'Mission : Choisir la carte',
    oneBodyPreMatchSub: 'L’hôte choisit la carte avant de lancer le braquage.',
    oneBodyVaultRewardLabel: 'Prime du Coffre',
    oneBodyFreeBonusLabel: 'Bonus Diamant',
    oneBodyStakeLostLabel: 'Mise perdue dans le coffre',
    oneBodyBestGradeShort: 'Note',
    oneBodyBestTimeShort: 'Temps',
    oneBodyCameraSwitcherAria: 'Sélecteur de caméra',
    oneBodyDuoSwitcherAria: 'Basculer Yeux et Mains',
    oneBodyAgentFallbackName: 'Agent',
  },
  en: {
    langName: 'English',
    dir: 'ltr',
    brandName: 'TitritGames',
    splashPlayersBadge: '2–4 Players',
    splashLoading: 'Loading...',
    roomLabel: 'Room',
    lobbyShort: 'Lobby',
    copyShort: 'Copy',
    copiedShort: 'Copied',
    backToRoomMenu: 'Room Lobby',
    micShort: 'Mic',
    micActive: 'Mic On',
    micMuted: 'Mic Muted',
    micOff: 'Mic Off',
    enableMic: 'Enable Mic',
    leaveRoom: 'Leave Room',
    leaveConfirmTitle: 'Leave the room?',
    leaveConfirmBody: 'You will leave the active match and voice call.',
    leaveConfirmCancel: 'Stay',
    leaveConfirmConfirm: 'Yes, leave',
    youTag: '(You)',
    hostTag: 'Host',
    guestTag: 'Guest',
    playerTag: 'Player',
    aiTag: 'AI',
    statusReady: 'Ready',
    statusConnected: 'Connected',
    statusWaiting: 'Waiting',
    orDivider: 'OR',
    retryBtn: 'Retry',
    backBtn: 'Back',
    closeBtn: 'Close',
    toastCodeCopied: 'Code copied!',
    toastLinkCopied: 'Invite link copied!',
    toastPlayerJoined: 'A player joined the room!',
    toastSoloStarted: 'AI mode ready!',
    toastRoomFull: 'This room is full (4 players maximum).',
    welcomeBadge: 'Welcome',
    welcomeNameQuestion: 'What is your name?',
    welcomeNamePlaceholder: 'e.g. Alex (blank = Player 1 by default)',
    welcomeNameHelper: 'Leave blank to use your default seat name (Player 1 to Player 4).',
    lobbyHeadline: '2–4 Player Parcheesi & Monopoly with live voice.',
    lobbySubtitlePrefix: 'Create a private room to play ',
    lobbySubtitleStrong: 'Parcheesi & Classic Monopoly',
    lobbySubtitleSuffix: ' with up to 4 players, crisp voice audio, chat, and 3D dice.',
    homeTagline: 'Private rooms · 2–4 players',
    soloCta: 'Play with AI',
    yourNameLabel: 'Your name',
    yourNamePlaceholder: 'e.g. Alex, Mia, Sam…',
    tabJoin: 'Join Room',
    createBtn: 'Create Room',
    creatingBtn: 'Creating…',
    shareCodeLabel: 'Room Code',
    copyCodeBtn: 'Copy code',
    codeCopiedBtn: 'Copied!',
    copyLinkBtn: 'Copy link',
    linkCopiedBtn: 'Link copied!',
    waitingPartner: 'Waiting for players…',
    cancelBtn: 'Cancel',
    joinCodeLabel: '4-character code',
    joinBtn: 'Join',
    joiningBtn: 'Joining…',
    errEnterNameCreate: 'Enter your name first to create a room.',
    errEnterNameJoin: 'Enter your name before joining.',
    errInvalidCode: 'Enter the full 4-character room code.',
    roomMenuTitle: 'TitritGames Lobby',
    roomMenuSubtitle: 'Up to 4 players on voice. The host picks Parcheesi, Monopoly, or MIRAGE.',
    roomMenuWaitingPlayers: 'Waiting for a player…',
    roomMenuPlayersReady: 'Ready to play!',
    roomMenuPlayersCountLabel: 'Players',
    roomMenuOpenSeat: 'Open Seat',
    roomMenuOpenSeatHint: 'Share the room code',
    roomMenuAiOpponentsLabel: 'AI Opponents',
    roomMenuAi1: '1 AI (2P)',
    roomMenuAi2: '2 AI (3P)',
    roomMenuAi3: '3 AI (4P)',
    roomMenuDiceLabel: 'Dice Mode',
    roomMenuDice1: '1 Die',
    roomMenuDice2: '2 Dice',
    roomMenuDiceHostHint: 'Host choice',
    roomMenuModeLabel: 'Board',
    roomMenuMode1v1: '2 Players',
    roomMenuMode4p: '4 Players',
    roomMenuParcheesiBadge: 'CLASSIC BOARD · 68 TILES',
    roomMenuParcheesiTitle: 'Royal Parcheesi',
    roomMenuParcheesiDesc: '2 to 4 players, exit on 5, capture +20, center home +10.',
    roomMenuPlayBtn: 'Play Parcheesi',
    roomMenuPlayWaitingBtn: 'Waiting for a player…',
    roomMenuGuestWaitingBadge: 'Waiting for host to pick a game…',
    roomMenuMonopolyBadge: 'FULL BOARD · 40 SPACES',
    roomMenuMonopolyTitle: 'Classic Monopoly',
    roomMenuMonopolyDesc: 'Buy, auction, build houses & hotels, and trade with 2 to 4 players.',
    roomMenuMonopolyPlayBtn: 'Play Monopoly',
    roomMenuMonopolyRulesLink: 'Rules',
    roomMenuMonopolyTokenLabel: 'Your token',
    diceSkinTitle: '3D Dice Style',
    diceSkinSimple: 'Simple',
    diceSkinGirly: 'Girly',
    diceSkinGolden: 'Golden',
    diceSkinQuickAria: 'Switch 3D dice style',
    voiceSpeaking: 'Speaking…',
    voiceListening: 'Mic active',
    voiceMuted: 'Mic muted',
    voiceNoMic: 'Chat only',
    voiceWaitingSlot: 'Open seat',
    voiceStatusLive: 'Voice Live',
    voiceStatusLive4g: 'Voice 4G',
    voiceStatusConnecting: 'Connecting…',
    voiceStatusReconnecting: 'Reconnecting…',
    voiceStatusWaiting: 'Waiting…',
    voiceStatusBlocked: 'Voice Blocked — Retry',
    voiceStatusRetryShort: 'Retry',
    tapToHearPartner: 'Tap to enable voice',
    tapToEnableVoice: 'Tap to enable voice',
    micUnavailableHint: 'Microphone unavailable on this device — you can still listen and chat.',
    micHttpsRequiredHint: 'Secure HTTPS connection required for microphone — you can still play and chat.',
    micDeniedHint: 'Microphone denied — allow mic access in your browser to speak.',
    micPermissionDenied: 'Mic permission denied',
    audioAndMicTitle: 'Audio & Mic',
    audioGameSounds: 'Game Sounds',
    audioVoiceVolume: 'Voice Volume',
    audioMicrophone: 'Microphone',
    audioMicTest: 'Mic Test',
    audioStatusConnected: 'Connected',
    audioStatusReconnecting: 'Reconnecting…',
    audioStatusMicOff: 'Mic Off',
    audioRefreshBtn: 'Refresh Audio',
    audioDefaultMic: 'System Default',
    syncingMatch: 'Syncing match…',
    micStatusActive: 'Mic: Active',
    micStatusMuted: 'Mic: Muted',
    micStatusDenied: 'Mic: Denied',
    voicePeersConnected: 'Voice: {connected}/{total} peers connected',
    reconnectVoiceBtn: 'Reconnect Voice',
    soloWelcomeChat: 'Ready for a match of Parcheesi, Monopoly, or MIRAGE?',
    chatTitle: 'Live Chat',
    chatEmpty: 'Say hello or send a quick reaction!',
    chatPlaceholder: 'Type a message…',
    chatSendBtn: 'Send',
    chatToggleLabel: 'Chat',
    chatOpenAria: 'Open chat',
    chatCloseAria: 'Close chat',
    chatDragAria: 'Drag chat bubble or tap to open',
    reactionThrowPrompt: 'Throw at',
    reactionTapToThrowAria: 'Send reaction to',
    reactionCooldownHint: 'Hold on…',
    reactionSfxMuteAria: 'Mute reaction sounds',
    reactionSfxUnmuteAria: 'Unmute reaction sounds',
    reactionSoundboardLabel: 'Sounds',
    reactionTomatoSplatPop: 'SPLAT ! 🍅💦',
    throwableRose: 'Rose',
    throwableConfetti: 'Confetti',
    throwablePillow: 'Pillow',
    throwableCrown: 'Crown',
    throwableTomato: 'Tomato',
    sfxDrumroll: 'Drumroll',
    sfxTrombone: 'Sad Trombone',
    sfxApplause: 'Applause',
    sfxChaching: 'Cha-Ching',
    sfxEvillaugh: 'Evil Laugh',
    toolbarAiShort: 'AI',
    toolbarAiMode: 'AI Mode',
    toolbarLivePrefix: 'Room •',
    toolbarLanguageLabel: 'Language',
    toolbarSfxLabel: 'Sound effects',
    toolbarSettingsLabel: 'Settings',
    rulesShort: 'Rules',
    tradeShort: 'Trade',
    sfxOn: 'On',
    sfxOff: 'Off',
    parcheesiRollBtn: 'Roll Dice',
    parcheesiRollingBtn: 'Rolling…',
    parcheesiChoosePawn: 'Pick a pawn',
    parcheesiWaitingTurn: 'Turn:',
    parcheesiYourTurn: 'Your turn!',
    parcheesiBonusReady: 'Bonus ready',
    parcheesiNoLegalMovesPassing: 'No legal moves — passing turn',
    parcheesiNoLegalMovesBonus: 'No legal move for bonus',
    parcheesiWinnerTitle: 'Parcheesi Victory!',
    parcheesiPlayAgain: 'Play Again',
    parcheesiRulesTitle: 'Parcheesi Rules',
    parcheesiRulesSubtitle: 'Essential rules to master the board.',
    parcheesiRulesGoalTitle: 'Objective',
    parcheesiRulesGoalBody: 'Bring all 4 of your pawns into the center goal with an exact count.',
    parcheesiRulesExitTitle: 'Exit on 5',
    parcheesiRulesExitBody: 'Roll a 5 (or two dice summing to 5) to move a pawn out of your corner base.',
    parcheesiRulesBonusTitle: 'Captures +20 & Home +10',
    parcheesiRulesBonusBody: 'Capturing an opponent grants +20 steps. Reaching the center goal grants +10 steps.',
    parcheesiRulesSafeTitle: 'Safe Stars & Blockades',
    parcheesiRulesSafeBody: 'Gray star tiles protect pawns from capture. Two same-color pawns form an impassable blockade.',
    parcheesiRulesDoublesTitle: 'Doubles & Extra Roll',
    parcheesiRulesDoublesBody: 'Rolling doubles grants an extra roll, while 3 doubles in a row forfeits the roll.',
    parcheesiGotItBtn: 'Got it!',
    monoPropertiesBtn: 'My Properties',
    monoRollBtn: 'Roll Dice',
    monoRollingBtn: 'Rolling…',
    monoEndTurnBtn: 'End Turn',
    monoBuyBtn: 'Buy',
    monoAuctionBtn: 'Auction',
    monoPayFineBtn: 'Pay $50',
    monoUseJailCardBtn: 'Use Jail Card',
    monoPayDebtBtn: 'Pay Debt',
    monoBankruptBtn: 'Declare Bankruptcy',
    monoBankruptBadge: 'Bankrupt',
    monoInJailBadge: 'Jail',
    monoYourTurn: 'Your turn',
    monoWaitingFor: 'Turn:',
    monoWinnerTitle: 'Monopoly Winner!',
    monoPlayAgain: 'New Game',
    monoDeedTitle: 'Title Deed',
    monoRentBase: 'Base rent',
    monoRentMonopoly: 'Full color set (×2)',
    monoRentHouse1: 'With 1 house',
    monoRentHouse2: 'With 2 houses',
    monoRentHouse3: 'With 3 houses',
    monoRentHouse4: 'With 4 houses',
    monoRentHotel: 'With Hotel',
    monoHouseCostLabel: 'House cost',
    monoMortgageValueLabel: 'Mortgage value',
    monoUnmortgageCostLabel: 'Unmortgage cost',
    monoMortgagedStamp: 'MORTGAGED',
    monoBuildHouseBtn: 'Build House',
    monoBuildHotelBtn: 'Build Hotel',
    monoSellHouseBtn: 'Sell House',
    monoMortgageBtn: 'Mortgage',
    monoUnmortgageBtn: 'Unmortgage',
    monoOwnerLabel: 'Owner',
    monoUnownedLabel: 'Available from Bank',
    monoMyPropertiesTitle: 'My Properties',
    monoNoPropertiesYet: 'No properties owned yet.',
    monoCashLabel: 'Cash',
    monoNetWorthLabel: 'Net Worth',
    monoJailCardsLabel: 'Jail Cards',
    monoAuctionTitle: 'Live Auction',
    monoCurrentBidLabel: 'Current Bid',
    monoHighestBidderLabel: 'Highest Bidder',
    monoNoBidsYet: 'No bids yet',
    monoYourBidTurn: 'Your turn to bid',
    monoWaitingBidder: 'Waiting for',
    monoBidBtn: 'Bid',
    monoPassBtn: 'Pass',
    monoPassedBadge: 'Passed',
    monoTradeTitle: 'Propose Trade',
    monoTradeWithLabel: 'Trade with',
    monoTradeYouOffer: 'You offer',
    monoTradeYouRequest: 'You request',
    monoTradeSendBtn: 'Send Offer',
    monoTradeAcceptBtn: 'Accept',
    monoTradeDeclineBtn: 'Decline',
    monoTradeCounterBtn: 'Counter',
    monoTradeIncomingTitle: 'Incoming Trade Offer',
    monoTradeWaitingResponse: 'Waiting for response…',
    monoTradeNoTradeableProps: 'No tradeable properties',
    monoChanceLabel: 'Chance',
    monoChestLabel: 'Community Chest',
    monoCardContinueBtn: 'Continue',
    monoRulesTitle: 'Monopoly Rules Guide',
    monoRulesSubtitle: 'Classic rules to build your real estate empire.',
    monoRulesBasicsTitle: 'GO & Salary',
    monoRulesBasicsBody: 'Every player starts on GO with $1,500. Passing GO pays $200.',
    monoRulesBuyTitle: 'Buying & Auctions',
    monoRulesBuyBody: 'Declining an unowned property sends it immediately to an open auction for all players.',
    monoRulesBuildTitle: 'Houses & Hotels',
    monoRulesBuildBody: 'Own a full color group to double base rent and build evenly up to a Hotel.',
    monoRulesJailTitle: 'Jail',
    monoRulesJailBody: 'Leave Jail by rolling doubles, paying $50, or using a Get Out of Jail Free card.',
    monoRulesBankruptcyTitle: 'Bankruptcy & Victory',
    monoRulesBankruptcyBody: 'Bankrupt players leave the turn rotation. The last solvent player wins!',
    monoDebtBannerTitle: 'Funds Needed',
    monoDebtBannerHint: 'Mortgage properties or sell houses to cover your debt.',
    monoRailroadRent1: '1 railroad owned',
    monoRailroadRent2: '2 railroads owned',
    monoRailroadRent3: '3 railroads owned',
    monoRailroadRent4: '4 railroads owned',
    monoUtilityDesc1: '1 utility owned: 4× dice roll.',
    monoUtilityDesc2: '2 utilities owned: 10× dice roll.',
    roomMenuMirageBadge: 'VOICE BLUFF · 2–4P',
    roomMenuMirageTitle: 'KEDBA: Mirage',
    roomMenuMirageDesc: 'Play 1–3 relics face down, bluff over live voice chat, and expose liars with KEDBA!',
    roomMenuMiragePlayBtn: 'Play KEDBA: Mirage',
    roomMenuPlayersBadge: '2–4 Players',
    chooseYourMask: 'Choose Your Character',
    mirageMaskFalcon: 'Ziko the Fennec',
    mirageMaskCobra: 'Mimi the Cat',
    mirageMaskLion: 'Simba the Lion',
    mirageMaskPhoenix: 'Bobo the Owl',
    mirageMaskFalconSub: 'Sly Bluffer',
    mirageMaskCobraSub: 'Sweet Trickster',
    mirageMaskLionSub: 'Bold Challenger',
    mirageMaskPhoenixSub: 'Sharp Detective',
    mirageRelicSun: 'Gold Sun',
    mirageRelicMoon: 'Silver Moon',
    mirageRelicStar: 'Emerald Star',
    mirageRelicCrown: 'Royal Crown',
    mirageWildcardTag: 'Wild',
    mirageTargetLabel: 'Target Relic',
    mirageRoundLabel: 'Round',
    mirageYourTurn: 'Your Turn',
    mirageSelectCardsHint: 'Select 1 to 3 cards to place face down',
    mirageMustCallKedbaHint: 'Final showdown: slam KEDBA! to reveal',
    mirageWaitingTurn: 'Turn:',
    miragePlayBtn: 'PLAY',
    mirageKedbaBtn: 'KEDBA!',
    mirageTablePotLabel: 'Center Pile',
    mirageTableEmptyHint: 'Open the round by placing 1 to 3 relics',
    mirageRoundIntroTitle: 'New Round',
    mirageRoundIntroSub: 'Claim only this relic… or bluff with a straight face!',
    mirageAccusedBy: 'accuses',
    mirageOutcomeKedba: 'KEDBA EXPOSED!',
    mirageOutcomeTruth: 'IT WAS THE TRUTH!',
    mirageSealShattered: 'Seal Shattered!',
    mirageEliminatedBadge: 'Eliminated',
    mirageSafeBadge: 'Hand Clear',
    mirageSealsLeft: 'seals',
    mirageSyncingTable: 'Syncing royal table…',
    mirageWinnerTitle: 'Master of Bluff!',
    mirageWinnerSubtitle: 'Last survivor standing at the KEDBA: Mirage table!',
    miragePlayAgain: 'Play Again',
    mirageRulesTitle: 'How to Play KEDBA: Mirage',
    mirageRulesSubtitle: 'Voice bluffing, poker faces, and high-stakes flips in 3 steps.',
    mirageRulesStep1Title: '1. The Target Relic',
    mirageRulesStep1Body: 'Each round announces one Target Relic (Gold Sun, Silver Moon, or Emerald Star). The 20-card royal deck includes 2 Royal Crowns that act as universal Wildcards.',
    mirageRulesStep2Title: '2. Play & Bluff Live',
    mirageRulesStep2Body: 'On your turn, pick 1 to 3 cards and slide them face down claiming they match the Target Relic. Sell your story over live voice chat!',
    mirageRulesStep3Title: '3. Slam KEDBA! & Shatter Seals',
    mirageRulesStep3Body: 'Think the last player lied? Hit KEDBA! before playing. Cards flip in 3D: even one mismatched card shatters a Royal Seal from the bluffer; if truthful, the accuser loses a Seal. Reach 0 Seals and you are eliminated!',
    mirageGotItBtn: 'Deal Cards!',
    roomMenuPoolBadge: '3D BILLIARDS · 60 FPS',
    roomMenuPoolTitle: '8-Ball Pool',
    roomMenuPoolDesc: 'Luxury oak & pastel felt table, cue spin physics, optional aiming guide, and official 8-Ball rules.',
    roomMenuPoolPlayBtn: 'Play 8-Ball Pool',
    roomMenuPoolPlayersBadge: '2 Players',
    poolGuideLabel: 'Aiming Guide',
    poolGuideOn: 'ON',
    poolGuideOff: 'OFF',
    poolGuideBadgeOn: 'Guide: ON',
    poolGuideBadgeOff: 'Guide: OFF',
    readyActiveBtn: 'Ready',
    readyWaitingBtn: 'Waiting…',
    readyProgressBanner: 'Ready: {ready}/{total} — Waiting for all players',
    readyAllReadyBadge: 'Ready: {ready}/{total} — All players are ready!',
    offlineBadge: 'Offline',
    poolAimMutualLabel: 'Precision Aim Guide (both players must agree)',
    poolAimMutualOnHint: 'ON',
    poolAimMutualOffHint: 'OFF until both agree',
    hostFailoverPromotedToast: '{name} is now acting Host',
    hostFailoverRestoredToast: '{name} has resumed Host control',
    authSignInPill: 'Sign In',
    authModalTitle: 'TITRITGames Account',
    authModalSubtitle: 'Sync your coins, unlocked maps, and stats across all your devices.',
    authContinueGoogle: 'Continue with Google',
    authTabSignIn: 'Sign In',
    authTabSignUp: 'Create Account',
    authPseudoLabel: 'Display Name',
    authPseudoPlaceholder: 'e.g. Alex, Sara…',
    authEmailLabel: 'Email',
    authEmailPlaceholder: 'you@example.com',
    authPasswordLabel: 'Password',
    authPasswordPlaceholder: 'At least 6 characters',
    authShowPasswordAria: 'Show password',
    authHidePasswordAria: 'Hide password',
    authForgotPasswordLink: 'Forgot password?',
    authResetTitle: 'Reset Password',
    authResetSubtitle: 'Enter your email address and we will send you a password reset link.',
    authResetSendBtn: 'Send Reset Link',
    authResetSentSuccess: 'Reset link sent! Check your inbox and spam folder.',
    authBackToSignIn: 'Back to Sign In',
    authSignInSubmitBtn: 'Sign In',
    authSignUpSubmitBtn: 'Create Account',
    authContinueGuestBtn: 'Continue as Guest →',
    authSyncBenefitNote: 'Your local coins and progress merge automatically.',
    authErrInvalidCredential: 'Incorrect email or password.',
    authErrEmailInUse: 'This email is already registered. Sign in or use another email.',
    authErrWeakPassword: 'Password must be at least 6 characters long.',
    authErrInvalidEmail: 'Please enter a valid email address.',
    authErrPopupClosed: 'Sign-in window was closed before completing.',
    authErrPopupBlocked: 'Popup was blocked by your browser. Redirecting…',
    authErrProviderDisabled: 'This sign-in provider is not enabled yet in Firebase Console (Authentication → Sign-in method).',
    authErrNetwork: 'Network connection interrupted. Please check your connection and retry.',
    authErrTooManyRequests: 'Too many attempts. Please wait a moment and try again.',
    authErrUnauthorizedDomain: 'This domain must be added in Firebase Console → Authentication → Settings.',
    authErrGeneric: 'Unable to sign in right now. Try again or continue as Guest.',
    authErrPseudoRequired: 'Please enter a display name (at least 2 characters).',
    profileTitle: 'My Profile',
    profileProviderGoogle: 'Google Account',
    profileProviderEmail: 'Email Account',
    profileProviderGuest: 'Guest Mode',
    profileCloudSynced: 'Cloud Synced',
    profileLocalOnly: 'Local on this device',
    profilePseudoSaveBtn: 'Save',
    profilePseudoSavedToast: 'Display name updated!',
    profileCoinsLabel: 'Synced Coins',
    profileStatsPlayed: 'Matches',
    profileStatsWins: 'Wins',
    profileStatsPoints: 'Points',
    profileUnlocksTitle: 'Progress & Collection',
    profileKitchenMapsLabel: 'Tagine Chaos',
    profileHeistMapsLabel: 'Agent 404',
    profilePoolCuesLabel: 'Pool Cues',
    profileUpgradeAccountBtn: 'Save my account (Google / Email)',
    profileUpgradeAccountHint: 'Keep your coins, maps, and profile synced on phone and desktop.',
    profileSignOutBtn: 'Sign Out',
    profileSignOutConfirmTitle: 'Sign out of this account?',
    profileSignOutConfirmYes: 'Yes, Sign Out',
    profileSignOutConfirmCancel: 'Cancel',
    profileSignOutDisabledInMatch: 'Finish or leave the current match before signing out.',
    profileSignedInToast: 'Account signed in & synced!',
    profileSignedOutToast: 'You are now playing as Guest.',
    poolSkinLabel: 'Table & Cue',
    poolSkinClassic: 'Classic',
    poolSkinGirly: 'Girly',
    poolSkinGolden: 'Golden',
    poolSolids: 'Solids',
    poolStripes: 'Stripes',
    poolOpenTable: 'Open Table',
    poolEightBallShot: '8-Ball Shot!',
    poolBallInHand: 'Ball in Hand',
    poolBallInHandHint: 'Drag the cue ball then confirm',
    poolPlaceConfirm: 'Place ball here',
    poolPlaceInvalid: 'Invalid spot',
    poolFoul: 'Foul',
    poolScratch: 'Foul — cue ball scratched!',
    poolFoulNoHit: 'Foul — no ball hit!',
    poolFoulWrongBall: 'Foul — wrong ball hit first!',
    poolFoulNoRail: 'Foul — no cushion hit!',
    poolFoulIllegalBreak: 'Foul — illegal break!',
    poolEightRespot: '8-Ball re-spotted — shoot again!',
    poolYourTurn: 'Your Turn',
    poolBreakShot: 'Break Shot!',
    poolWaitingTurn: 'Turn:',
    poolSpinTitle: 'Cue Ball Spin',
    poolSpinReset: 'Center',
    poolSpinAria: 'Adjust cue ball spin',
    poolPowerPullHint: 'Pull to shoot',
    poolFineAimLeftAria: 'Fine aim left',
    poolFineAimRightAria: 'Fine aim right',
    poolFullscreenEnter: 'Fullscreen',
    poolFullscreenExit: 'Exit Fullscreen',
    poolCueSelectorBtn: 'Change Cue',
    poolCueSelectorTitle: 'Select Your Cue',
    poolCueSelectorSubtitle: 'Switch cues anytime without interrupting your match',
    landscapeEnterRotate: 'Landscape Big Screen',
    landscapeExitRotate: 'Exit Landscape Mode',
    poolSpectatorBadge: 'Live Spectator Mode',
    poolSwapPlayersBtn: 'Swap Players',
    poolRematchBtn: 'Rematch',
    poolWinTitle: '8-Ball Victory!',
    poolWinSubEight: 'Sunk the 8-ball cleanly for the win!',
    poolWinSubEarlyEight: 'Opponent pocketed the 8-ball early!',
    poolWinSubScratchEight: 'Opponent scratched on the 8-ball!',
    poolWinSubWrongPocketEight: 'Opponent pocketed the 8-ball in the wrong pocket!',
    poolShotClockLabel: '30s Clock',
    poolShotClockOn: 'ON',
    poolShotClockOff: 'OFF',
    poolCallPocketLabel: 'Call 8-Ball',
    poolCallPocketPrompt: 'Select a pocket for the 8-Ball',
    poolCallPocketSelected: 'Pocket called — ready to shoot',
    poolTimeFoul: 'Time Foul!',
    poolBadgeStreak: 'Hot Streak',
    poolBadgeBank: 'Bank Shot',
    poolBadgeCombo: 'Combo Shot',
    poolBadgeRunOut: 'Run Out!',
    poolStatAccuracy: 'Accuracy',
    poolStatBestStreak: 'Best Streak',
    poolStatFouls: 'Fouls',
    poolNextChallengerBtn: 'Next Challenger (Winner Stays)',
    poolQueueNextUp: 'Next up',
    poolPowerCancelHint: 'Cancel',
    poolRulesTitle: '8-Ball Pool Rules',
    poolRulesSubtitle: 'Precision, English spin, and strategy: clear your group, then sink the 8.',
    poolRulesStep1Title: '1. Break & Open Table',
    poolRulesStep1Body: 'The table stays open after the break. Legally pocketing a Solid (1–7) or Stripe (9–15) locks your group for the match.',
    poolRulesStep2Title: '2. Keep Turning & Fouls',
    poolRulesStep2Body: 'Pocket one of your own balls to shoot again. Scratching, hitting an opponent’s ball first, or missing a rail gives Ball in Hand.',
    poolRulesStep3Title: '3. Sink the 8-Ball to Win',
    poolRulesStep3Body: 'Once all 7 of your balls are pocketed, sink the 8-ball cleanly to win! Pocketing it early or scratching on the 8 loses immediately.',
    roomMenuHez2Badge: 'Moroccan Carta · 40 Cards',
    roomMenuHez2Title: 'Hez 2',
    roomMenuHez2Desc: 'Authentic Moroccan card game: stackable 7 (+2), 6 (+1), 2 (Skip), 11 (Wish Suit), and full 2–4 player podium rounds!',
    roomMenuHez2PlayBtn: 'Play Hez 2',
    hez2ShortTitle: 'Hez 2',
    hez2YourTurnPrompt: 'Your turn! Play a card or tap the draw pile.',
    hez2WaitingTurn: 'Turn:',
    hez2NoPlayableTapDraw: 'No playable card — tap the draw pile (+1).',
    hez2UnderAttack7Prompt: 'Under +{n} attack! Stack a 7 or tap Draw.',
    hez2UnderAttack6Prompt: 'Under +{n} attack! Stack a 6 or tap Draw.',
    hez2DrawAction: 'Draw',
    hez2WishBadge: 'Change Suit',
    hez2ChooseSuitTitle: 'Choose the New Suit',
    hez2ChooseSuitHeader: 'Choose Suit',
    hez2ChooseSuitSubtitle: 'The next player must follow your chosen suit.',
    hez2ChoosingSuitWait: 'is choosing a suit…',
    hez2WishedSuitLabel: 'Wished Suit',
    hez2TablePotLabel: 'Pot',
    hez2YourTurnShort: 'Your Turn',
    hez2OtherTurnShort: "{name}'s Turn",
    hez2StakeLocked: 'Stake Locked',
    hez2CoinsWon: 'Coins Won',
    hez2WatchingOthersLive: 'Watching the rest of the round live!',
    hez2YourHandAria: 'Your card hand',
    hez2RoundOverTitle: 'Round Podium!',
    hez2RoundOverSubtitle: 'Final Moroccan Carta standings for this round.',
    hez2RematchBtn: 'Rematch',
    hez2RulesTitle: 'Hez 2 Rules',
    hez2RulesSubtitle: '40-card Moroccan Carta: empty your hand first!',
    hez2RuleGoalTitle: 'How to Play',
    hez2RuleGoalBody: 'Each player starts with 4 cards. Match the active suit or top rank, or tap the deck to draw 1 card and pass. You may win on any legal final card.',
    hez2Rule7Title: '7 — Hez 2 (+2 Stackable)',
    hez2Rule7Body: 'Next player draws 2 cards and loses their turn unless they stack another 7 or a 6 of the same suit (+3, +4, +5…).',
    hez2Rule6Title: '6 — Hez 1 (+1 Stackable)',
    hez2Rule6Body: 'Next player draws 1 card and loses their turn unless they stack another 6 or a 7 of the same suit (+2, +3, +4…).',
    hez2Rule2Title: '2 — Skip Turn',
    hez2Rule2Body: 'Skips the next active player clockwise (unblockable). With 2 active players left, you immediately play again!',
    hez2Rule11Title: '11 — Change Suit',
    hez2Rule11Body: 'Playable on any normal turn (cannot cancel a +2 or +1 attack) to choose the active suit: Coins, Cups, Swords, or Clubs.',
    hez2RulePodiumTitle: '3–4 Player Podium Continuation',
    hez2RulePodiumBody: 'When a player empties their hand, they claim their podium medal (1st, 2nd, 3rd) and their final special card still resolves while the remaining players finish the round!',
    casinoWalletLabel: 'Wallet',
    casinoCoinsUnit: 'coins',
    casinoFreeRefillBtn: '+100 Free',
    casinoClaimingRefillBtn: 'Claiming +100…',
    casinoRefillToast: '+100 Coins Added!',
    casinoRefillAvailableIn: 'Available in',
    casinoStakeTitle: 'VIP Match Stake',
    casinoStakeSubtitle: 'Pick your chip tier before launching. Winner takes the pot!',
    casinoStakeHostOnly: 'Stake set by host',
    casinoStakeFreeLabel: 'Friendly',
    casinoStakeFreeShort: 'Free',
    casinoPotLabel: 'Pot',
    casinoProjectedPot: 'Live Pot',
    casinoEntryBetLabel: 'Buy-in',
    casinoInsufficientShort: 'Not enough coins',
    casinoAnteBanner: 'Pot Locked',
    casinoWinBannerTitle: 'Pot Won!',
    casinoPodiumSplitHint: '75% 1st · 25% 2nd on 3–4P podium',
    casinoFriendlyTag: 'Friendly match (0 coins)',
    pwaBannerTitle: 'Install TitritGames',
    pwaBannerSub: 'Play full-screen like a native mobile game.',
    pwaInstallBtn: 'Install App',
    pwaIosPillBtn: 'Add to Home Screen',
    pwaIosGuideTitle: 'Install on iPhone in 5 seconds',
    pwaIosStep1: 'Tap the Share button in the Safari toolbar.',
    pwaIosStep2: 'Tap “Add to Home Screen”.',
    pwaDismissAria: 'Dismiss install banner',
    inviteReadyBadge: 'Invite link ready for room',
    inviteReadyHint: 'Enter your name (or leave blank) and tap Join.',
    shareInviteBtn: 'Share Invite',
    shareInviteText: 'Join my TitritGames room! Room code:',
    toastInviteShared: 'Invite shared!',
    errorBoundaryTitle: 'Oops, something went wrong',
    errorBoundarySub: 'Your room, voice call, and chat remain connected.',
    reconnectingTitle: 'Reconnecting to your room…',
    adSponsored: 'Sponsored',
    chooseYourDice: 'Choose Your Dice',
    chooseYourCue: 'Choose Your Cue',
    startMatchBtn: 'Start Match',
    readyBtn: 'Ready',
    playBreakBtn: 'Play & Break',
    overallTab: 'Overall',
    winRateLabel: 'Win Rate',
    waitingEllipsis: 'Waiting…',
    copyCodeTitle: 'Copy Code',
    rankingBtnLabel: 'Ranking',
    scoreboardTitle: 'Room Ranking',
    scoreboardPointsUnit: 'pts',
    scoreboardEmptyTitle: 'No finished matches yet',
    scoreboardEmptyHint: 'Finish any match to crown the royal podium!',
    scoreboardResetBtn: 'Reset Scores',
    scoreboardResetConfirmBtn: 'Confirm Reset',
    scoreboardResetCancelBtn: 'Cancel',
    scoreboardBreakdownTitle: '5-Game Breakdown',
    scoreboardWinsShort: 'W',
    lobbyStartGameBtn: 'Start Game',
    lobbySoloBadge: 'Solo AI Room',
    lobbyPlayersRange2to4: '2–4P',
    lobbyPlayersRange1v1: '1v1',
    lobbyGameShortHez2: 'Hez 2',
    lobbyGameShortPool: '8-Ball',
    lobbyGameShortParcheesi: 'Parcheesi',
    lobbyGameShortMonopoly: 'Monopoly',
    lobbyGameShortMirage: 'KEDBA: Mirage',
    cueClassicLabel: 'Walnut & Teal',
    cueGirlyLabel: 'Rosewood Pearl',
    cueGoldenLabel: 'Ebony & 24K Gold',
    cueClassicSub: 'Tournament balance',
    cueGirlySub: 'Satin pearl finish',
    cueGoldenSub: 'VIP Masterwork',
    diceGearSavedHint: 'Saved automatically for your next matches',
    preMatchGuestHint: 'Waiting for the host to start the match…',
    selectedBadge: 'Selected',
    tableStakesLabel: 'Table Stakes',
    lobbyPotShort: 'Pot',
    bannerTagHez2: 'Carta · Classic',
    bannerTagPool: '120Hz Physics',
    bannerTagParcheesi: 'Board · Dice',
    bannerTagMonopoly: 'Empire · Deals',
    bannerTagMirage: 'Voice Bluff · Cards',
    bannerTagImpostor: 'Voice Impostor · 3D',
    lobbyPlayersRange3to4Voice: '3–4P · Voice',
    lobbyGameShortImpostor: 'Wahed fihum Tenaz',
    lobbyShortLabel: 'Lobby',
    rulesBtn: 'Rules',
    close: 'Close',
    gotIt: 'Got it!',
    youShort: 'You',
    unmuteMic: 'Unmute microphone',
    muteMic: 'Mute microphone',
    playAgain: 'Play Again',
    impostorTitleShort: 'Wahed fihum Tenaz',
    impostorPreMatchTitle: 'Wahed fihum Tenaz · Character & Mode',
    impostorModeLabel: 'Game Mode',
    impostorModeBarra: 'Impostor (Barra Salfa)',
    impostorModeBarraSub: 'Impostor gets NO word and must bluff!',
    impostorModeUndercover: 'Intruder (Undercover)',
    impostorModeUndercoverSub: 'Intruder gets a sneaky close decoy word!',
    impostorCategoryLabel: 'Secret Category',
    impostorSyncingStage: 'Syncing stage…',
    impostorPhaseRoleReveal: 'Secret Word',
    impostorPhaseClueRound: 'Clue Round',
    impostorPhaseDebate: 'Voice Debate',
    impostorPhaseVoting: 'Secret Vote',
    impostorPhaseReveal: 'Unmasking!',
    impostorPhaseLastChance: 'Last Chance!',
    impostorGameOverTitle: 'Round Over',
    impostorRoleRevealHint: 'Press & hold the card to peek at your secret role!',
    impostorHoldToPeek: 'HOLD TO PEEK',
    impostorReleaseToHide: 'Release to hide',
    impostorYouAreImpostor: 'YOU ARE THE IMPOSTOR!',
    impostorImpostorTip: 'Listen closely to everyone’s clues and blend right in!',
    impostorSecretWordLabel: 'Your Secret Word',
    impostorIntruderWordLabel: 'Intruder’s Word',
    impostorCrewTip: 'Drop a clever clue without giving it away!',
    impostorKeepSecretNote: 'Keep your screen hidden!',
    impostorReadyBtn: 'Got it, Ready!',
    impostorWaitingReady: 'Ready! Waiting…',
    impostorGivesClueBanner: 'is giving a clue…',
    impostorDebateBanner: 'Voice Debate! Who sounds super suspicious?',
    impostorVotingBanner: 'Vote for the suspect!',
    impostorTieVoteBanner: 'It’s a tie! Nobody gets exposed…',
    impostorExposedBanner: 'EXPOSED! You caught the Impostor!',
    impostorInnocentBlamedBanner: 'Oops! That was an innocent player…',
    impostorVotedStamp: 'VOTED ✓',
    impostorStampExposed: 'EXPOSED!',
    impostorStampInnocent: 'INNOCENT!',
    impostorTapToVote: 'Tap to vote',
    impostorLastChanceSelfPrompt: 'Guess the secret word to steal the victory!',
    impostorLastChanceWatchPrompt: 'is guessing the secret word…',
    impostorCrewWinsTitle: 'CREW VICTORY!',
    impostorImpostorWinsTitle: 'IMPOSTOR WINS!',
    impostorWasImpostorLabel: 'The Impostor was',
    impostorWasIntruderLabel: 'The Intruder was',
    impostorReasonGuessedWord: 'Unbelievable! The Impostor guessed the secret word!',
    impostorReasonFailedGuess: 'Missed! The Impostor failed the Last Chance guess.',
    impostorReasonCaughtUndercover: 'Sharp detectives! The Intruder was caught.',
    impostorReasonSurvivedTie: 'Split vote — the Impostor slips away!',
    impostorReasonSurvivedVote: 'An innocent teammate got blamed!',
    impostorPeekMiniBtn: 'My Word',
    impostorClueInputPlaceholder: 'Optional short clue (or speak live)…',
    impostorDoneNextBtn: 'Pass Turn',
    impostorListenCloselyHint: 'Listen carefully to every voice clue…',
    impostorVoteNowBtn: 'Vote Now',
    impostorVoteLockedHint: 'Vote locked! You can still switch before time runs out.',
    impostorTapCharacterHint: 'Tap another character to cast your secret vote.',
    impostorDrumrollHint: 'Drumroll please… unmasking the top suspect!',
    impostorLastChanceFooterHint: 'High stakes! One tap to steal the entire pot…',
    impostorRulesTitle: 'Rules · Wahed fihum Tenaz',
    impostorRulesSubtitle: '3–4 Players · Voice Deduction',
    impostorRuleStep1Title: '1. Peek at Your Secret Word',
    impostorRuleStep1Desc: 'Hold your card to check your word. In Barra Salfa mode the Impostor gets NO word; in Undercover mode the Intruder gets a sneaky close word!',
    impostorRuleStep2Title: '2. Two Fast Voice Clue Rounds',
    impostorRuleStep2Desc: 'When the spotlight lands on you, give a playful voice (or text) clue without giving away the exact word.',
    impostorRuleStep3Title: '3. Debate & Secret Vote',
    impostorRuleStep3Desc: 'Grill each other over voice, drop comic stamps, and tap a character to cast your secret vote.',
    impostorRuleStep4Title: '4. Last Chance & VIP Pot',
    impostorRuleStep4Desc: 'If caught in Barra Salfa mode, the Impostor gets 12s to pick the secret word from 6 choices and steal the full pot! Otherwise Crew splits the pot.',
    lobbyGameShortOneBody: 'Agent 404',
    bannerTagOneBody: '2–3P • 3D Co-op',
    lobbyPlayersRange2to3Coop: '2–3P',
    lobbyGameShortKitchen: 'Tagine Chaos',
    bannerTagKitchen: '1–4P • 3D Co-op',
    lobbyPlayersRange1to4: '1–4P',
    kitchenTakePlaceBtn: 'Take/Place',
    kitchenWorkBtn: 'Chop/Wash',
    kitchenChopLabel: 'Chop',
    kitchenWashLabel: 'Wash',
    kitchenServedCounter: 'Served',
    kitchenPointsShort: 'pts',
    kitchenControlsHint: 'WASD · Arrows: Move · Space · E: Take/Place · F · Shift: Chop/Wash',
    kitchenRecipesBtnLabel: 'Recipes',
    kitchenRecipesModalTitle: 'Recipe Book · 8 Moroccan Dishes',
    kitchenRecipesModalSubtitle: 'Ingredients, cooking stations, and timers',
    kitchenRecipesClose: 'Close',
    kitchenRecipeChopTag: 'Chop',
    kitchenRecipeNoBurn: 'Never burns',
    kitchenRecipeOrLabel: 'or',
    kitchenItemPlate: 'Clean Plate',
    kitchenItemDirtyPlate: 'Dirty Plate',
    kitchenItemChoppedSuffix: 'chopped',
    kitchenItemBurntLabel: 'Burnt',
    kitchenItemTaginePot: 'Clay Tagine Pot',
    kitchenItemCouscoussier: 'Brass Couscoussier',
    kitchenItemTeapot: 'Silver Berrad Teapot',
    kitchenItemExtinguisher: 'Fire Extinguisher',
    kitchenStationMajmar: 'Majmar Stove',
    kitchenStationCouscous: 'Couscous Steamer',
    kitchenStationGriddle: 'Iron Griddle (Msemen & Tacos)',
    kitchenStationTeaBurner: 'Tea Burner',
    kitchenStationPizzaOven: 'Wood-Fired Pizza Oven',
    kitchenStationCuttingBoard: 'Cutting Board',
    kitchenStationServingPass: 'Serving Pass',
    kitchenStationPlateStack: 'Clean Plates',
    kitchenStationDirtyReturn: 'Dirty Plates',
    kitchenStationSink: 'Wash Sink',
    kitchenStationTrash: 'Trash Bin',
    kitchenStationCounter: 'Prep Counter',
    chatDropToHide: 'Drop here to hide',
    chatRestoreAria: 'Show chat bubble',
    kitchenWebglRecovering: 'Restoring 3D…',
    kitchenRulesTitle: 'Rules · Tagine Chaos',
    kitchenRulesSubtitle: '1–4 Players · 3D Moroccan Kitchen',
    kitchenRulesDesc1: 'Grab fresh ingredients from the 9 crates (Meat, Chicken, Veggies, Dough, Mint, Tea Seeds, Sugar, Sauces & Cheese).',
    kitchenRulesDesc2: 'Cook on the Majmar, Couscoussier, Griddle (Msemen & Tacos), Wood-Fired Pizza Oven, or Tea Burner (Mint + Tea + Sugar).',
    kitchenRulesDesc3: 'Pass ingredients across the central island and keep the red fire extinguisher close!',
    kitchenExtinguishLabel: 'Spray',
    kitchenGoBanner: 'COOK!',
    kitchenTipShort: 'TIP',
    kitchenWrongDishToast: 'Not on any order!',
    kitchenFireAlertPill: 'FIRE! Grab the extinguisher!',
    kitchenFinal30sToast: 'FINAL 30 SECONDS!',
    kitchenEndSuccessTitle: 'SHIFT COMPLETE!',
    kitchenEndFailTitle: 'KITCHEN CLOSED!',
    kitchenEndSubtitleSuccess: 'The Riad courtyard guests loved every dish!',
    kitchenEndSubtitleFail: 'Reach the first goal to earn a kitchen star!',
    kitchenStatOrdersServed: 'Orders Served',
    kitchenStatTotalScore: 'Total Score',
    kitchenStatExpiredOrders: 'Expired Orders',
    kitchenStatFiresExtinguished: 'Fires Put Out',
    kitchenPlayAgainBtn: 'Play Again',
    kitchenBackToSalonBtn: 'Back to Salon',
    kitchenWaitingHostRematch: 'Waiting for host to play again…',
    kitchenSquadLabel: 'Kitchen Squad',
    kitchenCoopSyncing: 'Syncing kitchen…',
    kitchenChefFallbackPrefix: 'Chef',
    kitchenPreMatchTitle: 'Kitchen Shift Setup',
    kitchenPreMatchSub: 'Choose your kitchen and Chef character',
    coopFreeModeLabel: 'Co-op Mode · Free',
    kitchenChefGenderTitle: 'Choose your Chef character',
    kitchenChefBoyLabel: 'Boy Chef',
    kitchenChefGirlLabel: 'Girl Chef',
    kitchenStakePayoutPreview: 'Star payouts: 1★ 1.15× · 2★ 1.5× · 3★ 2×',
    kitchenFreeTipPreview: 'Free tip bonus: 1★ +15 · 2★ +30 · 3★ +45',
    kitchenCoinRewardLabel: 'Shift Coin Reward',
    kitchenCoinLostStakeLabel: 'Stake lost',
    kitchenJoystickAria: 'Chef movement joystick',
    kitchenScoreboardBestScore: 'Best',
    kitchenScoreboardDishes: 'Dishes',
    kitchenEndSubtitleFailPrefix: 'Score',
    kitchenEndSubtitleFailSuffix: 'pts to earn your first kitchen star!',
    kitchenMapSelectorLabel: 'Kitchen',
    kitchenMapRandom: 'Random',
    kitchenMapLockedHint: '🔒 Earn at least 1★ in "{map}" to unlock!',
    kitchenMapRandomUnlockBadge: '2 kitchens',
    kitchenMapRandomLockedHint: '🔒 Unlock 2 kitchens to enable Random mode!',
    kitchenMapUnlockedBanner: '🔓 NEW KITCHEN UNLOCKED: {map}!',
    kitchenAllMapsMasteredBanner: '👑 ALL 3 KITCHENS MASTERED!',
    kitchenNextMapBtn: 'Next Kitchen',
    oneBodyBackToSalon: 'Back to Salon',
    oneBodyRoleEyes: 'The Eyes',
    oneBodyRoleLegs: 'The Legs',
    oneBodyRoleHands: 'The Hands',
    oneBodyCctvRec: 'REC • CAM-01',
    oneBodyEyesStatus: 'Live CCTV feed · Guide The Legs by voice',
    oneBodyLegsControlsHint: 'WASD · Arrows · Joystick',
    oneBodyHandsNoObject: 'No object in range — Tell The Legs to move closer',
    oneBodyStationLaserBox: 'Laser Control Box',
    oneBodyStationKeypad: 'Vault Security Keypad',
    oneBodyStationVaultLock: 'Armored Safe Lock',
    oneBodyStationDiamondCase: 'Diamond Display Case',
    oneBodyRulesTitle: 'Rules · Agent 404',
    oneBodyRulesSubtitle: '2–3 Players · 3D Co-op Heist',
    oneBodyRuleEyesDesc: 'The Eyes watch the entire 3D Neon Museum from overhead CCTV and guide the team by voice.',
    oneBodyRuleLegsDesc: 'The Legs walk blind inside pitch-black darkness, navigating solely by voice and tactile wall bumps.',
    oneBodyRuleHandsDesc: 'The Hands lock into macro close-up whenever the agent steps within 2.5 units of a museum station.',
    oneBodyCoughBtn: 'Cough',
    oneBodyCoughBubble: '*KOFF!*',
    oneBodyAlertsLabel: 'Alerts',
    oneBodyAlertLaser: 'Laser tripped!',
    oneBodyAlertGuard: 'Spotted by a guard!',
    oneBodyVaultCodeLabel: 'Vault Code',
    oneBodyObjLasers: 'Lasers',
    oneBodyObjKeypad: 'PIN',
    oneBodyObjLock: 'Safe',
    oneBodyObjDiamond: 'Diamond',
    oneBodyObjExit: 'Exit',
    oneBodyStationSolved: 'Station bypassed!',
    oneBodyWireTitle: 'Cut Laser Wires',
    oneBodyWireHint: 'Cut cables in this order',
    oneBodyWireCyan: 'Cyan',
    oneBodyWireRed: 'Red',
    oneBodyWireAmber: 'Gold',
    oneBodyWireEmerald: 'Green',
    oneBodyKeypadTitle: 'Vault Security PIN',
    oneBodyKeypadAskEyes: 'Code shown to Eyes',
    oneBodyKeypadError: 'WRONG PIN',
    oneBodySafeTitle: 'Crack Safe Tumblers',
    oneBodySafeHint: 'Align dial with the glowing sweet spot',
    oneBodySafeLockBtn: 'Lock Pin',
    oneBodyDiamondTitle: 'Laser Glass Cutter',
    oneBodyDiamondHint: 'Trace the ring or hold the cutter',
    oneBodyDiamondHoldBtn: 'Hold Laser Cutter',
    oneBodyDiamondGrabBtn: 'Grab Diamond',
    oneBodyVaultOpenedToast: 'Vault Unlocked!',
    oneBodyLasersOffToast: 'Lasers Disabled!',
    oneBodyDiamondStolenToast: 'Diamond Stolen! Reach the Exit!',
    oneBodyExtractedTitle: 'Extraction Complete!',
    oneBodyExtractedSubtitle: 'The Diamond is secured. Clean heist!',
    oneBodyReplayBtn: 'Replay',
    oneBodySwapAutoOn: '⚡ Auto: ON',
    oneBodySwapAutoOff: '⚡ Auto: OFF',
    oneBodyShortCircuitWarnPrefix: '⚡ SHORT-CIRCUIT IN',
    oneBodyNewRolePrefix: '⚡ NEW ROLE:',
    oneBodyVictoryTitle: 'HEIST COMPLETE!',
    oneBodyDefeatTitle: 'TIME’S UP — LOCKDOWN!',
    oneBodyGradeLabel: 'Heist Grade',
    oneBodyStatTimeLeft: 'Time Remaining',
    oneBodyStatAlerts: 'Alerts Triggered',
    oneBodyStatSwaps: 'Swaps Survived',
    oneBodyChecklistTitle: 'Heist Progress',
    oneBodyPlayAgainBtn: 'Play Again',
    oneBodyObjectInRange: 'Object in range!',
    oneBodyWaitingForHost: 'Waiting for host…',
    oneBodyLeaveMatchBtn: 'Leave',
    oneBodySyncingMission: 'Syncing mission…',
    oneBodyRoleCoPilot: 'Co-Pilot',
    oneBodyRoleEyesHands: 'Eyes + Hands',
    oneBodyModeDuo: 'DUO',
    oneBodyModeTrio: 'TRIO',
    oneBodyKeypadClear: 'CLR',
    oneBodyKeypadOk: 'OK',
    oneBodyRestoring3D: 'Restoring 3D…',
    oneBodyMapSelectorLabel: 'Heist Map',
    oneBodyMapRandom: 'Random',
    oneBodyMapLockedHint: '🔒 Beat "{map}" to unlock this map!',
    oneBodyMapRandomUnlockBadge: 'Unlock 2 maps',
    oneBodyMapRandomLockedHint: '🔒 Unlock 2 maps to enable Random mode!',
    oneBodyMapUnlockedBanner: '🔓 NEW MAP UNLOCKED: {map}!',
    oneBodyAllMapsMasteredBanner: '👑 ALL 5 HEISTS MASTERED!',
    oneBodyNextMapBtn: 'Next Map →',
    oneBodyPreMatchTitle: 'Mission: Choose Map',
    oneBodyPreMatchSub: 'The host selects the heist map before launching.',
    oneBodyVaultRewardLabel: 'Vault Reward',
    oneBodyFreeBonusLabel: 'Diamond Bonus',
    oneBodyStakeLostLabel: 'Stake lost to the vault',
    oneBodyBestGradeShort: 'Best',
    oneBodyBestTimeShort: 'Time',
    oneBodyCameraSwitcherAria: 'Camera switcher',
    oneBodyDuoSwitcherAria: 'Eyes and Hands switch',
    oneBodyAgentFallbackName: 'Agent',
  },
  ar: {
    langName: 'العربية',
    dir: 'rtl',
    brandName: 'TitritGames',
    splashPlayersBadge: '2–4 لاعبين',
    splashLoading: 'جاري التحميل...',
    roomLabel: 'الغرفة',
    lobbyShort: 'الغرفة',
    copyShort: 'نسخ',
    copiedShort: 'تم النسخ',
    backToRoomMenu: 'قائمة الغرفة',
    micShort: 'الميكروفون',
    micActive: 'الميكروفون مفعل',
    micMuted: 'الميكروفون مكتوم',
    micOff: 'بدون ميكروفون',
    enableMic: 'تفعيل الميكروفون',
    leaveRoom: 'مغادرة الغرفة',
    leaveConfirmTitle: 'مغادرة الغرفة؟',
    leaveConfirmBody: 'ستغادر المباراة الحالية والمكالمة الصوتية.',
    leaveConfirmCancel: 'البقاء',
    leaveConfirmConfirm: 'نعم، مغادرة',
    youTag: '(أنت)',
    hostTag: 'المضيف',
    guestTag: 'ضيف',
    playerTag: 'لاعب',
    aiTag: 'ذكاء',
    statusReady: 'جاهز',
    statusConnected: 'متصل',
    statusWaiting: 'في الانتظار',
    orDivider: 'أو',
    retryBtn: 'إعادة المحاولة',
    backBtn: 'رجوع',
    closeBtn: 'إغلاق',
    toastCodeCopied: 'تم نسخ الرمز!',
    toastLinkCopied: 'تم نسخ رابط الدعوة!',
    toastPlayerJoined: 'انضم لاعب جديد إلى الغرفة!',
    toastSoloStarted: 'وضع الذكاء الاصطناعي جاهز!',
    toastRoomFull: 'هذه الغرفة ممتلئة (الحد الأقصى 4 لاعبين).',
    welcomeBadge: 'مرحباً بك',
    welcomeNameQuestion: 'ما اسمك؟',
    welcomeNamePlaceholder: 'مثال: سامي (فارغ = لاعب 1 افتراضياً)',
    welcomeNameHelper: 'إذا تُرك فارغاً سيُمنح لك اسم افتراضي من لاعب 1 إلى لاعب 4.',
    lobbyHeadline: 'بارشيسي ومونوبولي من 2 إلى 4 لاعبين مع صوت مباشر.',
    lobbySubtitlePrefix: 'أنشئ غرفة خاصة والعب ',
    lobbySubtitleStrong: 'بارشيسي ومونوبولي الكلاسيكي',
    lobbySubtitleSuffix: ' حتى 4 لاعبين مع صوت واضح ودردشة فورية ونرد ثلاثي الأبعاد.',
    homeTagline: 'غرف خاصة · 2 إلى 4 لاعبين',
    soloCta: 'اللعب ضد الذكاء الاصطناعي',
    yourNameLabel: 'اسمك',
    yourNamePlaceholder: 'مثال: سامي، سارة، آدم…',
    tabJoin: 'انضم إلى غرفة',
    createBtn: 'إنشاء غرفة',
    creatingBtn: 'جارٍ الإنشاء…',
    shareCodeLabel: 'رمز الغرفة',
    copyCodeBtn: 'نسخ الرمز',
    codeCopiedBtn: 'تم النسخ!',
    copyLinkBtn: 'نسخ الرابط',
    linkCopiedBtn: 'تم نسخ الرابط!',
    waitingPartner: 'في انتظار بقية اللاعبين…',
    cancelBtn: 'إلغاء',
    joinCodeLabel: 'رمز من 4 أحرف',
    joinBtn: 'انضمام',
    joiningBtn: 'جارٍ الاتصال…',
    errEnterNameCreate: 'أدخل اسمك أولاً لإنشاء الغرفة.',
    errEnterNameJoin: 'أدخل اسمك قبل الانضمام.',
    errInvalidCode: 'أدخل رمز الغرفة الكامل المكون من 4 أحرف.',
    roomMenuTitle: 'غرفة اللعب',
    roomMenuSubtitle: 'حتى 4 لاعبين بالصوت. يختار المضيف بارشيسي أو مونوبولي أو ميراج.',
    roomMenuWaitingPlayers: 'في انتظار لاعب…',
    roomMenuPlayersReady: 'جاهزون للعب!',
    roomMenuPlayersCountLabel: 'اللاعبون',
    roomMenuOpenSeat: 'مقعد فارغ',
    roomMenuOpenSeatHint: 'شارك رمز الغرفة',
    roomMenuAiOpponentsLabel: 'خصوم الذكاء الاصطناعي',
    roomMenuAi1: '1 ذكاء (2)',
    roomMenuAi2: '2 ذكاء (3)',
    roomMenuAi3: '3 ذكاء (4)',
    roomMenuDiceLabel: 'عدد النرد',
    roomMenuDice1: 'نرد واحد',
    roomMenuDice2: 'نردان',
    roomMenuDiceHostHint: 'اختيار المضيف',
    roomMenuModeLabel: 'اللوحة',
    roomMenuMode1v1: 'لاعبان',
    roomMenuMode4p: '4 لاعبين',
    roomMenuParcheesiBadge: 'لوحة كلاسيكية · 68 خانة',
    roomMenuParcheesiTitle: 'بارشيسي الملكي',
    roomMenuParcheesiDesc: 'من 2 إلى 4 لاعبين، خروج بالرقم 5، أكل +20، وصول +10.',
    roomMenuPlayBtn: 'ابدأ بارشيسي',
    roomMenuPlayWaitingBtn: 'في انتظار لاعب…',
    roomMenuGuestWaitingBadge: 'في انتظار المضيف لبدء اللعبة…',
    roomMenuMonopolyBadge: 'لوحة كاملة · 40 خانة',
    roomMenuMonopolyTitle: 'مونوبولي الكلاسيكي',
    roomMenuMonopolyDesc: 'شراء ومزادات ومنازل وفنادق ومقايضات بين 2 إلى 4 لاعبين.',
    roomMenuMonopolyPlayBtn: 'ابدأ مونوبولي',
    roomMenuMonopolyRulesLink: 'القواعد',
    roomMenuMonopolyTokenLabel: 'قطعتك',
    diceSkinTitle: 'شكل النرد ثلاثي الأبعاد',
    diceSkinSimple: 'كلاسيكي',
    diceSkinGirly: 'وردي',
    diceSkinGolden: 'ذهبي',
    diceSkinQuickAria: 'تغيير شكل النرد ثلاثي الأبعاد',
    voiceSpeaking: 'يتحدث…',
    voiceListening: 'الصوت مفعل',
    voiceMuted: 'مكتوم',
    voiceNoMic: 'دردشة فقط',
    voiceWaitingSlot: 'مقعد متاح',
    voiceStatusLive: 'الصوت متصل',
    voiceStatusLive4g: 'صوت 4G',
    voiceStatusConnecting: 'جارٍ الاتصال…',
    voiceStatusReconnecting: 'إعادة الاتصال…',
    voiceStatusWaiting: 'في الانتظار…',
    voiceStatusBlocked: 'تعذر الصوت — أعد المحاولة',
    voiceStatusRetryShort: 'إعادة',
    tapToHearPartner: 'اضغط لتفعيل الصوت',
    tapToEnableVoice: 'اضغط لتفعيل الصوت',
    micUnavailableHint: 'الميكروفون غير متاح على هذا الجهاز — يمكنك الاستماع والدردشة.',
    micHttpsRequiredHint: 'يلزم اتصال HTTPS آمن لاستخدام الميكروفون — يمكنك اللعب والدردشة.',
    micDeniedHint: 'تم رفض الميكروفون — اسمح بالوصول في المتصفح للتحدث.',
    micPermissionDenied: 'تم رفض إذن الميكروفون',
    audioAndMicTitle: 'الصوت والميكروفون',
    audioGameSounds: 'أصوات اللعبة',
    audioVoiceVolume: 'صوت الدردشة',
    audioMicrophone: 'الميكروفون',
    audioMicTest: 'اختبار الميكروفون',
    audioStatusConnected: 'متصل',
    audioStatusReconnecting: 'إعادة الاتصال…',
    audioStatusMicOff: 'الميكروفون مغلق',
    audioRefreshBtn: 'تحديث الصوت',
    audioDefaultMic: 'الافتراضي للنظام',
    syncingMatch: 'جارٍ مزامنة المباراة…',
    micStatusActive: 'الميكروفون: نشط',
    micStatusMuted: 'الميكروفون: مكتوم',
    micStatusDenied: 'الميكروفون: مرفوض',
    voicePeersConnected: 'الصوت: {connected}/{total} متصل',
    reconnectVoiceBtn: 'إعادة توصيل الصوت',
    soloWelcomeChat: 'هل أنت مستعد لمباراة بارشيسي أو مونوبولي أو ميراج؟',
    chatTitle: 'الدردشة المباشرة',
    chatEmpty: 'قل مرحباً أو أرسل تفاعلاً سريعاً!',
    chatPlaceholder: 'اكتب رسالة…',
    chatSendBtn: 'إرسال',
    chatToggleLabel: 'الدردشة',
    chatOpenAria: 'فتح الدردشة',
    chatCloseAria: 'إغلاق الدردشة',
    chatDragAria: 'اسحب فقاعة الدردشة أو اضغط للفتح',
    reactionThrowPrompt: 'إرسال إلى',
    reactionTapToThrowAria: 'إرسال تفاعل إلى',
    reactionCooldownHint: 'انتظر لحظة…',
    reactionSfxMuteAria: 'كتم أصوات التفاعل',
    reactionSfxUnmuteAria: 'تشغيل أصوات التفاعل',
    reactionSoundboardLabel: 'أصوات',
    reactionTomatoSplatPop: 'طاخ ! 🍅💦',
    throwableRose: 'وردة',
    throwableConfetti: 'قصاصات احتفال',
    throwablePillow: 'وسادة',
    throwableCrown: 'تاج',
    throwableTomato: 'طماطم',
    sfxDrumroll: 'طبول',
    sfxTrombone: 'فشل',
    sfxApplause: 'تصفيق',
    sfxChaching: 'أموال',
    sfxEvillaugh: 'ضحكة شريرة',
    toolbarAiShort: 'ذكاء',
    toolbarAiMode: 'وضع الذكاء',
    toolbarLivePrefix: 'غرفة •',
    toolbarLanguageLabel: 'اللغة',
    toolbarSfxLabel: 'المؤثرات الصوتية',
    toolbarSettingsLabel: 'الإعدادات',
    rulesShort: 'القواعد',
    tradeShort: 'مقايضة',
    sfxOn: 'مفعل',
    sfxOff: 'مكتوم',
    parcheesiRollBtn: 'ارمِ النرد',
    parcheesiRollingBtn: 'جارٍ الرمي…',
    parcheesiChoosePawn: 'اختر قطعة',
    parcheesiWaitingTurn: 'دور',
    parcheesiYourTurn: 'دورك الآن!',
    parcheesiBonusReady: 'مكافأة جاهزة',
    parcheesiNoLegalMovesPassing: 'لا توجد حركة متاحة — الدور التالي',
    parcheesiNoLegalMovesBonus: 'لا يمكن لعب المكافأة',
    parcheesiWinnerTitle: 'فوز في بارشيسي!',
    parcheesiPlayAgain: 'العب مجدداً',
    parcheesiRulesTitle: 'قواعد بارشيسي',
    parcheesiRulesSubtitle: 'القواعد الأساسية للفوز على اللوحة.',
    parcheesiRulesGoalTitle: 'الهدف',
    parcheesiRulesGoalBody: 'أدخل جميع قطعك الأربع إلى المثلث المركزي بالعدد الدقيق.',
    parcheesiRulesExitTitle: 'الخروج بالرقم 5',
    parcheesiRulesExitBody: 'الحصول على 5 أو مجموع نردين يساوي 5 يُخرج قطعة من قاعدتك.',
    parcheesiRulesBonusTitle: 'أكل +20 والوصول +10',
    parcheesiRulesBonusBody: 'أكل قطعة خصم يمنحك +20 خطوة. إيصال قطعة للمركز يمنحك +10 خطوات.',
    parcheesiRulesSafeTitle: 'النجوم الآمنة والحواجز',
    parcheesiRulesSafeBody: 'خانات النجمة تحميك من الأكل. قطعتان من نفس اللون تشكلان حاجزاً مغلقاً.',
    parcheesiRulesDoublesTitle: 'المزدوج والرمية الإضافية',
    parcheesiRulesDoublesBody: 'المزدوج يمنحك رمية إضافية، لكن 3 مزدوجات متتالية تلغي الدور.',
    parcheesiGotItBtn: 'فهمت!',
    monoPropertiesBtn: 'ممتلكاتي',
    monoRollBtn: 'ارمِ النرد',
    monoRollingBtn: 'جارٍ الرمي…',
    monoEndTurnBtn: 'إنهاء الدور',
    monoBuyBtn: 'شراء',
    monoAuctionBtn: 'مزاد',
    monoPayFineBtn: 'دفع 50 $',
    monoUseJailCardBtn: 'بطاقة الخروج',
    monoPayDebtBtn: 'سداد الدين',
    monoBankruptBtn: 'إعلان الإفلاس',
    monoBankruptBadge: 'مفلس',
    monoInJailBadge: 'السجن',
    monoYourTurn: 'دورك الآن',
    monoWaitingFor: 'دور',
    monoWinnerTitle: 'الفائز في مونوبولي!',
    monoPlayAgain: 'مباراة جديدة',
    monoDeedTitle: 'صك الملكية',
    monoRentBase: 'الإيجار الأساسي',
    monoRentMonopoly: 'مجموعة كاملة (×2)',
    monoRentHouse1: 'مع منزل واحد',
    monoRentHouse2: 'مع منزلين',
    monoRentHouse3: 'مع 3 منازل',
    monoRentHouse4: 'مع 4 منازل',
    monoRentHotel: 'مع فندق',
    monoHouseCostLabel: 'سعر المنزل',
    monoMortgageValueLabel: 'قيمة الرهن',
    monoUnmortgageCostLabel: 'فك الرهن',
    monoMortgagedStamp: 'مرهون',
    monoBuildHouseBtn: 'بناء منزل',
    monoBuildHotelBtn: 'بناء فندق',
    monoSellHouseBtn: 'بيع منزل',
    monoMortgageBtn: 'رهن العقار',
    monoUnmortgageBtn: 'فك الرهن',
    monoOwnerLabel: 'المالك',
    monoUnownedLabel: 'متاح من البنك',
    monoMyPropertiesTitle: 'ممتلكاتي',
    monoNoPropertiesYet: 'لا تملك عقارات بعد.',
    monoCashLabel: 'الرصيد',
    monoNetWorthLabel: 'الثروة',
    monoJailCardsLabel: 'بطاقات السجن',
    monoAuctionTitle: 'مزاد مباشر',
    monoCurrentBidLabel: 'المزايدة الحالية',
    monoHighestBidderLabel: 'أعلى مزايد',
    monoNoBidsYet: 'لا توجد مزايدات',
    monoYourBidTurn: 'دورك للمزايدة',
    monoWaitingBidder: 'بانتظار',
    monoBidBtn: 'زايد',
    monoPassBtn: 'انسحاب',
    monoPassedBadge: 'منسحب',
    monoTradeTitle: 'عرض مقايضة',
    monoTradeWithLabel: 'المقايضة مع',
    monoTradeYouOffer: 'ما تقدمه',
    monoTradeYouRequest: 'ما تطلبه',
    monoTradeSendBtn: 'إرسال العرض',
    monoTradeAcceptBtn: 'قبول',
    monoTradeDeclineBtn: 'رفض',
    monoTradeCounterBtn: 'عرض مضاد',
    monoTradeIncomingTitle: 'عرض مقايضة وارد',
    monoTradeWaitingResponse: 'بانتظار الرد…',
    monoTradeNoTradeableProps: 'لا توجد عقارات للمقايضة',
    monoChanceLabel: 'فرصة',
    monoChestLabel: 'صندوق الجماعة',
    monoCardContinueBtn: 'متابعة',
    monoRulesTitle: 'دليل قواعد مونوبولي',
    monoRulesSubtitle: 'القواعد الكلاسيكية لبناء إمبراطوريتك العقارية.',
    monoRulesBasicsTitle: 'البداية والراتب',
    monoRulesBasicsBody: 'يبدأ كل لاعب على خانة البداية بمبلغ 1,500 $. المرور بالبداية يمنحك 200 $.',
    monoRulesBuyTitle: 'الشراء والمزادات',
    monoRulesBuyBody: 'عند رفض شراء عقار متاح، يُطرح فوراً في مزاد مفتوح لجميع اللاعبين.',
    monoRulesBuildTitle: 'المنازل والفنادق',
    monoRulesBuildBody: 'امتلاك جميع شوارع لون واحد يضاعف الإيجار ويتيح البناء المتوازن حتى الفندق.',
    monoRulesJailTitle: 'السجن',
    monoRulesJailBody: 'اخرج من السجن برمية مزدوجة أو بدفع 50 $ أو باستخدام بطاقة الخروج المجاني.',
    monoRulesBankruptcyTitle: 'الإفلاس والفوز',
    monoRulesBankruptcyBody: 'يخرج اللاعب المفلس من الدور ويبقى آخر لاعب قادر على السداد هو الفائز!',
    monoDebtBannerTitle: 'مطلوب توفير سيولة',
    monoDebtBannerHint: 'ارهن العقارات أو بع المنازل لتغطية الدين.',
    monoRailroadRent1: 'محطة واحدة',
    monoRailroadRent2: 'محطتان',
    monoRailroadRent3: '3 محطات',
    monoRailroadRent4: '4 محطات',
    monoUtilityDesc1: 'شركة واحدة: 4 × مجموع النرد.',
    monoUtilityDesc2: 'شركتان: 10 × مجموع النرد.',
    roomMenuMirageBadge: 'خداع صوتي · 2–4 لاعبين',
    roomMenuMirageTitle: 'كذبة : ميراج',
    roomMenuMirageDesc: 'ضع 1 إلى 3 بطاقات مقلوبة، اخدع خصومك بالصوت المباشر، واهتف كذبة! لكشف المخادع!',
    roomMenuMiragePlayBtn: 'ابدأ كذبة : ميراج',
    roomMenuPlayersBadge: '2–4 لاعبين',
    chooseYourMask: 'اختر شخصيتك',
    mirageMaskFalcon: 'زيكو الفنك',
    mirageMaskCobra: 'ميمي القطة',
    mirageMaskLion: 'سيمبا الأسد',
    mirageMaskPhoenix: 'بوبو البومة',
    mirageMaskFalconSub: 'مخادع ذكي',
    mirageMaskCobraSub: 'مكر بريء',
    mirageMaskLionSub: 'جريء ومغامر',
    mirageMaskPhoenixSub: 'محقق ذكي',
    mirageRelicSun: 'الشمس الذهبية',
    mirageRelicMoon: 'القمر الفضي',
    mirageRelicStar: 'النجمة الزمردية',
    mirageRelicCrown: 'التاج الملكي',
    mirageWildcardTag: 'جوكر',
    mirageTargetLabel: 'الرمز المطلوب',
    mirageRoundLabel: 'الجولة',
    mirageYourTurn: 'دورك الآن',
    mirageSelectCardsHint: 'اختر 1 إلى 3 بطاقات لوضعها مقلوبة',
    mirageMustCallKedbaHint: 'المواجهة الأخيرة: اضغط كذبة! لكشف البطاقات',
    mirageWaitingTurn: 'دور',
    miragePlayBtn: 'العب',
    mirageKedbaBtn: 'كذبة !',
    mirageTablePotLabel: 'كومة الطاولة',
    mirageTableEmptyHint: 'ابدأ الجولة بوضع 1 إلى 3 بطاقات مقلوبة',
    mirageRoundIntroTitle: 'جولة جديدة',
    mirageRoundIntroSub: 'أعلن عن هذا الرمز فقط… أو اخدع الجميع بثقة!',
    mirageAccusedBy: 'يتّهم',
    mirageOutcomeKedba: 'تم كشف الكذبة!',
    mirageOutcomeTruth: 'كانت الحقيقة!',
    mirageSealShattered: 'تحطم ختم ملكي!',
    mirageEliminatedBadge: 'مُقصى',
    mirageSafeBadge: 'يد فارغة',
    mirageSealsLeft: 'أختام',
    mirageSyncingTable: 'جارٍ مزامنة الطاولة الملكية…',
    mirageWinnerTitle: 'سيّد الخداع!',
    mirageWinnerSubtitle: 'آخر ناجٍ على طاولة كذبة : ميراج!',
    miragePlayAgain: 'العب مجدداً',
    mirageRulesTitle: 'قواعد كذبة : ميراج',
    mirageRulesSubtitle: 'خداع صوتي وحماس متواصل في 3 خطوات سريعة.',
    mirageRulesStep1Title: '1. الرمز الملكي للجولة',
    mirageRulesStep1Body: 'في كل جولة يُعلن رمز واحد مطلوب (الشمس الذهبية، القمر الفضي، أو النجمة الزمردية). تتكوّن المجموعة من 20 بطاقة منها بطاقتا تاج ملكي تعملان كجوكر شامل.',
    mirageRulesStep2Title: '2. العب واخدع بصوتك',
    mirageRulesStep2Body: 'في دورك، اختر 1 إلى 3 بطاقات وضعها مقلوبة مدّعياً أنها تطابق الرمز المطلوب. استخدم صوتك المباشر لإقناع الطاولة!',
    mirageRulesStep3Title: '3. اهتف كذبة! وحطّم الأختام',
    mirageRulesStep3Body: 'هل تشك في صدق اللاعب السابق؟ اضغط كذبة! لتنقلب بطاقاته ثلاثية الأبعاد: بطاقة واحدة مخالفة تحطّم ختماً من المخادع، وإن كان صادقاً يخسر المتّهم ختماً. عند 0 أختام يخرج اللاعب!',
    mirageGotItBtn: 'لنلعب الآن!',
    roomMenuPoolBadge: 'بلياردو ثلاثي الأبعاد · 60 إطار',
    roomMenuPoolTitle: 'بلياردو 8 كرات',
    roomMenuPoolDesc: 'طاولة فاخرة بخشب البلوط، تحكم بدوران الكرة البيضاء، دليل تصويب اختياري وقواعد 8 كرات الرسمية.',
    roomMenuPoolPlayBtn: 'ابدأ بلياردو 8 كرات',
    roomMenuPoolPlayersBadge: 'لاعبان',
    poolGuideLabel: 'دليل التصويب',
    poolGuideOn: 'مفعّل',
    poolGuideOff: 'متوقف',
    poolGuideBadgeOn: 'الدليل: مفعّل',
    poolGuideBadgeOff: 'الدليل: متوقف',
    readyActiveBtn: 'مستعد',
    readyWaitingBtn: 'في الانتظار…',
    readyProgressBanner: 'جاهزون: {ready}/{total} — في انتظار استعداد الجميع',
    readyAllReadyBadge: 'جاهزون: {ready}/{total} — الجميع مستعد!',
    offlineBadge: 'غير متصل',
    poolAimMutualLabel: 'سهم التصويب الدقيق (بموافقة اللاعبين معاً)',
    poolAimMutualOnHint: 'مفعّل',
    poolAimMutualOffHint: 'متوقف بدون اتفاق',
    hostFailoverPromotedToast: '{name} أصبح المضيف المؤقت للغرفة',
    hostFailoverRestoredToast: 'استعاد {name} إدارة الغرفة',
    authSignInPill: 'دخول',
    authModalTitle: 'حساب TITRITGames',
    authModalSubtitle: 'زامن عملاتك وخرائطك المفتوحة وإحصائياتك على جميع أجهزتك.',
    authContinueGoogle: 'المتابعة باستخدام Google',
    authTabSignIn: 'تسجيل الدخول',
    authTabSignUp: 'إنشاء حساب',
    authPseudoLabel: 'الاسم المستعار',
    authPseudoPlaceholder: 'مثال: يوسف، سلمى…',
    authEmailLabel: 'البريد الإلكتروني',
    authEmailPlaceholder: 'you@example.com',
    authPasswordLabel: 'كلمة المرور',
    authPasswordPlaceholder: '6 أحرف على الأقل',
    authShowPasswordAria: 'إظهار كلمة المرور',
    authHidePasswordAria: 'إخفاء كلمة المرور',
    authForgotPasswordLink: 'نسيت كلمة المرور؟',
    authResetTitle: 'إعادة تعيين كلمة المرور',
    authResetSubtitle: 'أدخل بريدك الإلكتروني وسنرسل لك رابطاً لإعادة تعيين كلمة المرور.',
    authResetSendBtn: 'إرسال الرابط',
    authResetSentSuccess: 'تم إرسال الرابط! تحقق من بريدك الوارد أو الرسائل غير المرغوب فيها.',
    authBackToSignIn: 'العودة لتسجيل الدخول',
    authSignInSubmitBtn: 'دخول',
    authSignUpSubmitBtn: 'إنشاء الحساب',
    authContinueGuestBtn: 'المتابعة كضيف ←',
    authSyncBenefitNote: 'يتم دمج عملاتك وتقدمك المحلي تلقائياً بدون فقدان.',
    authErrInvalidCredential: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    authErrEmailInUse: 'هذا البريد مستخدم بالفعل. سجّل الدخول أو جرّب بريداً آخر.',
    authErrWeakPassword: 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.',
    authErrInvalidEmail: 'البريد الإلكتروني غير صالح. تحقق من الصيغة.',
    authErrPopupClosed: 'تم إغلاق نافذة تسجيل الدخول قبل الإكمال.',
    authErrPopupBlocked: 'قام المتصفح بحظر النافذة المنبثقة. جارٍ التحويل…',
    authErrProviderDisabled: 'طريقة الدخول هذه غير مفعّلة بعد في Firebase Console (Authentication → Sign-in method).',
    authErrNetwork: 'اتصال الإنترنت غير مستقر. تحقق من الشبكة وحاول مجدداً.',
    authErrTooManyRequests: 'محاولات كثيرة جداً. انتظر لحظة ثم حاول مجدداً.',
    authErrUnauthorizedDomain: 'يجب إضافة هذا النطاق في Firebase Console → Authentication → Settings.',
    authErrGeneric: 'تعذر تسجيل الدخول حالياً. حاول مجدداً أو تابع كضيف.',
    authErrPseudoRequired: 'اختر اسماً مستعاراً (حرفان على الأقل).',
    profileTitle: 'ملفي الشخصي',
    profileProviderGoogle: 'حساب Google',
    profileProviderEmail: 'حساب بالبريد',
    profileProviderGuest: 'وضع الضيف',
    profileCloudSynced: 'متزامن سحابياً',
    profileLocalOnly: 'محلي على هذا الجهاز',
    profilePseudoSaveBtn: 'حفظ',
    profilePseudoSavedToast: 'تم تحديث الاسم!',
    profileCoinsLabel: 'العملات المتزامنة',
    profileStatsPlayed: 'مباريات',
    profileStatsWins: 'انتصارات',
    profileStatsPoints: 'نقاط',
    profileUnlocksTitle: 'التقدم والمجموعة',
    profileKitchenMapsLabel: 'الكوزينة شاعلة',
    profileHeistMapsLabel: 'تلاتة فواحد',
    profilePoolCuesLabel: 'عصي البلياردو',
    profileUpgradeAccountBtn: 'حفظ حسابي (Google / بريد إلكتروني)',
    profileUpgradeAccountHint: 'احتفظ بعملاتك وخرائطك واسمك على الهاتف والحاسوب.',
    profileSignOutBtn: 'تسجيل الخروج',
    profileSignOutConfirmTitle: 'هل تريد تسجيل الخروج من هذا الحساب؟',
    profileSignOutConfirmYes: 'نعم، خروج',
    profileSignOutConfirmCancel: 'إلغاء',
    profileSignOutDisabledInMatch: 'أنهِ المباراة الحالية أو غادرها قبل تسجيل الخروج.',
    profileSignedInToast: 'تم تسجيل الدخول ومزامنة حسابك!',
    profileSignedOutToast: 'أنت تلعب الآن كضيف.',
    poolSkinLabel: 'الطاولة والعصا',
    poolSkinClassic: 'كلاسيكي',
    poolSkinGirly: 'وردي',
    poolSkinGolden: 'ذهبي',
    poolSolids: 'كاملة',
    poolStripes: 'مخططة',
    poolOpenTable: 'طاولة مفتوحة',
    poolEightBallShot: 'ضربة الكرة 8!',
    poolBallInHand: 'الكرة في اليد',
    poolBallInHandHint: 'اسحب الكرة البيضاء ثم أكّد',
    poolPlaceConfirm: 'ضع الكرة هنا',
    poolPlaceInvalid: 'مكان غير متاح',
    poolFoul: 'خطأ',
    poolScratch: 'خطأ — سقطت الكرة البيضاء!',
    poolFoulNoHit: 'خطأ — لم تلمس أي كرة!',
    poolFoulWrongBall: 'خطأ — لمست الكرة الخطأ أولاً!',
    poolFoulNoRail: 'خطأ — لم تلمس أي حافة!',
    poolFoulIllegalBreak: 'خطأ — ضربة افتتاح غير قانونية!',
    poolEightRespot: 'أُعيدت الكرة 8 — دورك مجدداً!',
    poolYourTurn: 'دورك الآن',
    poolBreakShot: 'ضربة الافتتاح!',
    poolWaitingTurn: 'دور',
    poolSpinTitle: 'دوران الكرة البيضاء',
    poolSpinReset: 'توسيط',
    poolSpinAria: 'تعديل دوران الكرة البيضاء',
    poolPowerPullHint: 'اسحب للتسديد',
    poolFineAimLeftAria: 'تصويب دقيق يسار',
    poolFineAimRightAria: 'تصويب دقيق يمين',
    poolFullscreenEnter: 'ملء الشاشة',
    poolFullscreenExit: 'إنهاء ملء الشاشة',
    poolCueSelectorBtn: 'تغيير العصا',
    poolCueSelectorTitle: 'اختر عصا البلياردو',
    poolCueSelectorSubtitle: 'بدّل العصا في أي وقت دون مقاطعة المباراة',
    landscapeEnterRotate: 'وضع الشاشة العريضة',
    landscapeExitRotate: 'إنهاء الوضع العرضي',
    poolSpectatorBadge: 'مشاهدة مباشرة للمباراة',
    poolSwapPlayersBtn: 'تبديل اللاعبين',
    poolRematchBtn: 'مباراة جديدة',
    poolWinTitle: 'فوز بلياردو 8 كرات!',
    poolWinSubEight: 'تم إدخال الكرة 8 ببراعة!',
    poolWinSubEarlyEight: 'أدخل المنافس الكرة 8 مبكراً!',
    poolWinSubScratchEight: 'ارتكب المنافس خطأ على الكرة 8!',
    poolWinSubWrongPocketEight: 'أدخل المنافس الكرة 8 في الجيب الخطأ!',
    poolShotClockLabel: 'مؤقت 30 ث',
    poolShotClockOn: 'مفعّل',
    poolShotClockOff: 'معطّل',
    poolCallPocketLabel: 'تحديد جيب 8',
    poolCallPocketPrompt: 'اختر جيباً للكرة 8',
    poolCallPocketSelected: 'تم تحديد الجيب — جاهز للتسديد',
    poolTimeFoul: 'انتهى الوقت!',
    poolBadgeStreak: 'سلسلة رائعة',
    poolBadgeBank: 'ضربة ارتدادية',
    poolBadgeCombo: 'ضربة مزدوجة',
    poolBadgeRunOut: 'تصفية الطاولة!',
    poolStatAccuracy: 'الدقة',
    poolStatBestStreak: 'أفضل سلسلة',
    poolStatFouls: 'الأخطاء',
    poolNextChallengerBtn: 'المتحدي التالي (الفائز يبقى)',
    poolQueueNextUp: 'التالي',
    poolPowerCancelHint: 'إلغاء',
    poolRulesTitle: 'قواعد بلياردو 8 كرات',
    poolRulesSubtitle: 'دقة وتأثير دوران واستراتيجية: أنهِ مجموعتك ثم أدخل الكرة 8.',
    poolRulesStep1Title: '1. الافتتاح وتحديد المجموعة',
    poolRulesStep1Body: 'تبقى الطاولة مفتوحة بعد الافتتاح. أول لاعب يدخل كرة كاملة (1–7) أو مخططة (9–15) بشكل قانوني يحجز مجموعته.',
    poolRulesStep2Title: '2. استمرار الدور والأخطاء',
    poolRulesStep2Body: 'إدخال إحدى كراتك يمنحك ضربة إضافية. سقوط البيضاء أو لمس كرة الخصم أولاً أو عدم لمس أي حافة يمنح الخصم «الكرة في اليد».',
    poolRulesStep3Title: '3. الفوز بالكرة 8',
    poolRulesStep3Body: 'بعد إدخال كراتك السبع، أدخل الكرة 8 بشكل قانوني للفوز! إدخالها مبكراً أو ارتكاب خطأ معها يعني الخسارة فوراً.',
    roomMenuHez2Badge: 'كارطة مغربية · 40 ورقة',
    roomMenuHez2Title: 'هز 2',
    roomMenuHez2Desc: 'لعبة الكارطة المغربية الأصيلة: 7 (+2 متراكم)، 6 (+1)، 2 (تجاوز الدور)، 11 (تغيير النوع) ومنصة تتويج كاملة من 2 إلى 4 لاعبين!',
    roomMenuHez2PlayBtn: 'ابدأ هز 2',
    hez2ShortTitle: 'هز 2',
    hez2YourTurnPrompt: 'دورك الآن! العب ورقة أو اسحب من الكومة.',
    hez2WaitingTurn: 'دور',
    hez2NoPlayableTapDraw: 'لا توجد ورقة متاحة — اضغط على كومة السحب (+1).',
    hez2UnderAttack7Prompt: 'هجوم +{n}! ضع ورقة 7 للتراكم أو اسحب.',
    hez2UnderAttack6Prompt: 'هجوم +{n}! ضع ورقة 6 للتراكم أو اسحب.',
    hez2DrawAction: 'اسحب',
    hez2WishBadge: 'تغيير النوع',
    hez2ChooseSuitTitle: 'اختر النوع الجديد',
    hez2ChooseSuitHeader: 'اختر النوع',
    hez2ChooseSuitSubtitle: 'يجب على اللاعب التالي اتباع هذا النوع.',
    hez2ChoosingSuitWait: 'يختار النوع الجديد…',
    hez2WishedSuitLabel: 'النوع المطلوب',
    hez2TablePotLabel: 'المجموع',
    hez2YourTurnShort: 'دورك',
    hez2OtherTurnShort: 'دور {name}',
    hez2StakeLocked: 'تم تأكيد الرهان',
    hez2CoinsWon: 'العملات المكتسبة',
    hez2WatchingOthersLive: 'تشاهد بقية الجولة مباشرة!',
    hez2YourHandAria: 'أوراقك في اليد',
    hez2RoundOverTitle: 'منصة التتويج!',
    hez2RoundOverSubtitle: 'الترتيب النهائي لجولة هز 2.',
    hez2RematchBtn: 'جولة جديدة',
    hez2RulesTitle: 'قواعد لعبة هز 2',
    hez2RulesSubtitle: 'كارطة مغربية من 40 ورقة: تخلّص من أوراقك أولاً!',
    hez2RuleGoalTitle: 'طريقة اللعب',
    hez2RuleGoalBody: 'يحصل كل لاعب على 4 أوراق. العب ورقة من نفس النوع أو نفس الرقم، وإلا اسحب ورقة واحدة ويمر دورك. يمكنك إنهاء يدك بأي ورقة قانونية.',
    hez2Rule7Title: '7 — هز 2 (+2 متراكم)',
    hez2Rule7Body: 'يُجبر اللاعب التالي على سحب ورقتين وفقدان دوره، إلا إذا وضع ورقة 7 أخرى أو ورقة 6 من نفس النوع (+3، +4، +5…).',
    hez2Rule6Title: '6 — هز 1 (+1 متراكم)',
    hez2Rule6Body: 'يُجبر اللاعب التالي على سحب ورقة وفقدان دوره، إلا إذا وضع ورقة 6 أخرى أو ورقة 7 من نفس النوع (+2، +3، +4…).',
    hez2Rule2Title: '2 — تجاوز الدور',
    hez2Rule2Body: 'يتجاوز دور اللاعب التالي مباشرة دون صدّ. وعند بقاء لاعبين نشطين فقط، تلعب مجدداً فوراً!',
    hez2Rule11Title: '11 — طلب وتغيير النوع',
    hez2Rule11Body: 'تُلعب في الدور العادي فقط (لا تلغي هجوم +2 أو +1) لاختيار النوع النشط: ذهب، كباس، سيف، أو زراوط.',
    hez2RulePodiumTitle: 'استمرار المنصة في 3–4 لاعبين',
    hez2RulePodiumBody: 'عندما يُنهي لاعب أوراقه يحجز مرتبته (الأول، الثاني، الثالث) ويبقى مفعول ورقته الخاصة الأخيرة سارياً بينما يكمل الباقون الجولة حتى آخر لاعب!',
    casinoWalletLabel: 'المحفظة',
    casinoCoinsUnit: 'عملة',
    casinoFreeRefillBtn: '+100 مجاناً',
    casinoClaimingRefillBtn: 'جاري إضافة +100…',
    casinoRefillToast: 'تمت إضافة +100 عملة!',
    casinoRefillAvailableIn: 'متاح خلال',
    casinoStakeTitle: 'رهان الجولة الفاخر',
    casinoStakeSubtitle: 'اختر فئة الرقائق قبل بدء اللعبة. الفائز يحصد الجائزة الكبرى!',
    casinoStakeHostOnly: 'الرهان يحدده المضيف',
    casinoStakeFreeLabel: 'ودّي',
    casinoStakeFreeShort: 'مجاني',
    casinoPotLabel: 'الجائزة',
    casinoProjectedPot: 'مجموع الجائزة',
    casinoEntryBetLabel: 'الدخول',
    casinoInsufficientShort: 'الرصيد غير كافٍ',
    casinoAnteBanner: 'تم تثبيت الجائزة',
    casinoWinBannerTitle: 'فزت بالجائزة!',
    casinoPodiumSplitHint: '75% للأول · 25% للثاني في منصة 3–4 لاعبين',
    casinoFriendlyTag: 'جولة ودّية (0 عملة)',
    pwaBannerTitle: 'تثبيت TitritGames',
    pwaBannerSub: 'العب بملء الشاشة تماماً مثل تطبيق أصلي.',
    pwaInstallBtn: 'تثبيت التطبيق',
    pwaIosPillBtn: 'إضافة إلى الشاشة الرئيسية',
    pwaIosGuideTitle: 'ثبّت التطبيق على آيفون في 5 ثوانٍ',
    pwaIosStep1: 'اضغط على زر المشاركة في شريط سفاري.',
    pwaIosStep2: 'اختر «إضافة إلى الشاشة الرئيسية».',
    pwaDismissAria: 'إخفاء شريط التثبيت',
    inviteReadyBadge: 'دعوة جاهزة للغرفة',
    inviteReadyHint: 'أدخل اسمك (أو اتركه فارغاً) ثم اضغط انضمام.',
    shareInviteBtn: 'مشاركة الرابط',
    shareInviteText: 'انضم إلى غرفتي في TitritGames! رمز الغرفة:',
    toastInviteShared: 'تمت مشاركة الدعوة!',
    errorBoundaryTitle: 'عذراً، حدث خطأ غير متوقع',
    errorBoundarySub: 'تبقى غرفتك والمكالمة الصوتية والدردشة متصلة.',
    reconnectingTitle: 'جارٍ إعادة الاتصال بالغرفة…',
    adSponsored: 'إعلان',
    chooseYourDice: 'اختر النرد',
    chooseYourCue: 'اختر عصا البلياردو',
    startMatchBtn: 'ابدأ المباراة',
    readyBtn: 'جاهز',
    playBreakBtn: 'العب واكسر',
    overallTab: 'الترتيب العام',
    winRateLabel: 'نسبة الفوز',
    waitingEllipsis: 'في الانتظار…',
    copyCodeTitle: 'نسخ الرمز',
    rankingBtnLabel: 'الترتيب',
    scoreboardTitle: 'ترتيب الغرفة',
    scoreboardPointsUnit: 'نقطة',
    scoreboardEmptyTitle: 'لا توجد مباريات منتهية بعد',
    scoreboardEmptyHint: 'أكمل أي مباراة لتتويج منصة الأبطال!',
    scoreboardResetBtn: 'تصفير النتائج',
    scoreboardResetConfirmBtn: 'تأكيد التصفير',
    scoreboardResetCancelBtn: 'إلغاء',
    scoreboardBreakdownTitle: 'تفاصيل الألعاب الخمس',
    scoreboardWinsShort: 'فوز',
    lobbyStartGameBtn: 'ابدأ اللعبة',
    lobbySoloBadge: 'غرفة الذكاء الاصطناعي',
    lobbyPlayersRange2to4: '2–4 لاعبين',
    lobbyPlayersRange1v1: '1 ضد 1',
    lobbyGameShortHez2: 'هز 2',
    lobbyGameShortPool: 'بلياردو 8',
    lobbyGameShortParcheesi: 'بارشيسي',
    lobbyGameShortMonopoly: 'مونوبولي',
    lobbyGameShortMirage: 'كذبة : ميراج',
    cueClassicLabel: 'جوز وفيروزي',
    cueGirlyLabel: 'خشب الورد واللؤلؤ',
    cueGoldenLabel: 'أبنوس وذهب 24 قيراط',
    cueClassicSub: 'توازن كلاسيكي',
    cueGirlySub: 'لمسة لؤلؤية',
    cueGoldenSub: 'إصدار ملكي فاخر',
    diceGearSavedHint: 'يتم الحفظ تلقائياً لمبارياتك القادمة',
    preMatchGuestHint: 'بانتظار المضيف لبدء المباراة…',
    selectedBadge: 'محدد',
    tableStakesLabel: 'رهان الطاولة',
    lobbyPotShort: 'الرهان',
    bannerTagHez2: 'كارطة · كلاسيك',
    bannerTagPool: 'فيزياء 120Hz',
    bannerTagParcheesi: 'لوحة · نرد',
    bannerTagMonopoly: 'إمبراطورية · صفقات',
    bannerTagMirage: 'خداع صوتي · بطاقات',
    bannerTagImpostor: 'المحتال الصوتي · 3D',
    lobbyPlayersRange3to4Voice: '3–4 لاعبين · صوتي',
    lobbyGameShortImpostor: 'واحد فيهم طناز',
    lobbyShortLabel: 'الغرفة',
    rulesBtn: 'القواعد',
    close: 'إغلاق',
    gotIt: 'فهمت !',
    youShort: 'أنت',
    unmuteMic: 'تشغيل الميكروفون',
    muteMic: 'كتم الميكروفون',
    playAgain: 'العب مجدداً',
    impostorTitleShort: 'واحد فيهم طناز',
    impostorPreMatchTitle: 'واحد فيهم طناز · الشخصية والوضع',
    impostorModeLabel: 'وضع اللعب',
    impostorModeBarra: 'برا السالفة (المحتال)',
    impostorModeBarraSub: 'المحتال لا يعرف الكلمة وعليه التمثيل بذكاء!',
    impostorModeUndercover: 'الدخيل (كلمة مشابهة)',
    impostorModeUndercoverSub: 'الدخيل يحصل على كلمة قريبة ومخادعة!',
    impostorCategoryLabel: 'التصنيف السري',
    impostorSyncingStage: 'جاري تجهيز المسرح…',
    impostorPhaseRoleReveal: 'الكلمة السرية',
    impostorPhaseClueRound: 'جولة التلميحات',
    impostorPhaseDebate: 'نقاش صوتي',
    impostorPhaseVoting: 'تصويت سري',
    impostorPhaseReveal: 'كشف القناع !',
    impostorPhaseLastChance: 'الفرصة الأخيرة !',
    impostorGameOverTitle: 'نهاية الجولة',
    impostorRoleRevealHint: 'اضغط مطولاً على البطاقة لكشف دورك سراً!',
    impostorHoldToPeek: 'اضغط مطولاً للكشف',
    impostorReleaseToHide: 'اتركها للإخفاء',
    impostorYouAreImpostor: 'أنت المحتال !',
    impostorImpostorTip: 'استمع جيداً للتلميحات وحاول الاندماج بذكاء!',
    impostorSecretWordLabel: 'كلمتك السرية',
    impostorIntruderWordLabel: 'كلمة الدخيل',
    impostorCrewTip: 'أعطِ تلميحاً ذكياً دون كشف الكلمة!',
    impostorKeepSecretNote: 'لا تُظهر شاشتك لأحد!',
    impostorReadyBtn: 'حسناً، أنا جاهز!',
    impostorWaitingReady: 'جاهز! بانتظار البقية…',
    impostorGivesClueBanner: 'يعطي تلميحاً…',
    impostorDebateBanner: 'ناقشوا بالصوت! من يبدو مشبوهاً؟',
    impostorVotingBanner: 'صوّت ضد المشتبه به!',
    impostorTieVoteBanner: 'تعادل في الأصوات! لم ينكشف أحد…',
    impostorExposedBanner: 'انكشف! لقد أمسكتم بالمحتال!',
    impostorInnocentBlamedBanner: 'أوبس! كان لاعباً بريئاً…',
    impostorVotedStamp: 'تم التصويت ✓',
    impostorStampExposed: 'مكشوف !',
    impostorStampInnocent: 'بريء !',
    impostorTapToVote: 'اضغط للتصويت',
    impostorLastChanceSelfPrompt: 'خمّن الكلمة السرية لسرقة الفوز!',
    impostorLastChanceWatchPrompt: 'يحاول تخمين الكلمة السرية…',
    impostorCrewWinsTitle: 'فوز الفريق !',
    impostorImpostorWinsTitle: 'فوز المحتال !',
    impostorWasImpostorLabel: 'المحتال كان',
    impostorWasIntruderLabel: 'الدخيل كان',
    impostorReasonGuessedWord: 'مذهل! المحتال خمّن الكلمة السرية الصحيحة!',
    impostorReasonFailedGuess: 'أخطأ! فشل المحتال في الفرصة الأخيرة.',
    impostorReasonCaughtUndercover: 'أحسنتـم! تم كشف الدخيل بنجاح.',
    impostorReasonSurvivedTie: 'تعادل في التصويت — نجا المحتال!',
    impostorReasonSurvivedVote: 'تم اتهام لاعب بريء بالخطأ!',
    impostorPeekMiniBtn: 'كلمتي',
    impostorClueInputPlaceholder: 'تلميح اختياري (أو تحدث بالصوت)…',
    impostorDoneNextBtn: 'التالي',
    impostorListenCloselyHint: 'استمع جيداً لكل تلميح بالصوت…',
    impostorVoteNowBtn: 'صوّت الآن',
    impostorVoteLockedHint: 'تم تسجيل صوتك! يمكنك تغييره قبل انتهاء الوقت.',
    impostorTapCharacterHint: 'اضغط على شخصية أخرى للتصويت سراً.',
    impostorDrumrollHint: 'لحظة الحقيقة… من سينكشف قناعه؟',
    impostorLastChanceFooterHint: 'لحظة حاسمة! محاولة واحدة لسرقة الرهان…',
    impostorRulesTitle: 'قواعد · واحد فيهم طناز',
    impostorRulesSubtitle: '3 إلى 4 لاعبين · استنتاج صوتي',
    impostorRuleStep1Title: '1. اكشف كلمتك السرية',
    impostorRuleStep1Desc: 'اضغط مطولاً على البطاقة. في وضع برا السالفة لا يعرف المحتال الكلمة، وفي وضع الدخيل يحصل على كلمة مشابهة!',
    impostorRuleStep2Title: '2. جولتان من التلميحات الصوتية',
    impostorRuleStep2Desc: 'عندما يضيء المسرح عليك، أعطِ تلميحاً ذكياً بالصوت أو الكتابة دون فضح الكلمة.',
    impostorRuleStep3Title: '3. النقاش والتصويت السري',
    impostorRuleStep3Desc: 'ناقشوا بالصوت وأرسلوا الملصقات المضحكة ثم صوّتوا سراً ضد أكثر شخص مشبوه.',
    impostorRuleStep4Title: '4. الفرصة الأخيرة والرهان',
    impostorRuleStep4Desc: 'إذا انكشف المحتال في برا السالفة يحصل على 12 ثانية لتخمين الكلمة من 6 خيارات وسرقة كل الرهان، وإلا يتقاسم الفريق الجائزة!',
    lobbyGameShortOneBody: 'تلاتة فواحد',
    bannerTagOneBody: '2-3 لاعبين • تعاوني 3D',
    lobbyPlayersRange2to3Coop: '2–3 لاعبين',
    lobbyGameShortKitchen: 'الكوزينة شاعلة!',
    bannerTagKitchen: '1–4 لاعبين • طبخ 3D',
    lobbyPlayersRange1to4: '1–4',
    kitchenTakePlaceBtn: 'أخذ/وضع',
    kitchenWorkBtn: 'تقطيع/غسل',
    kitchenChopLabel: 'تقطيع',
    kitchenWashLabel: 'غسل',
    kitchenServedCounter: 'أطباق مقدمة',
    kitchenPointsShort: 'نقطة',
    kitchenControlsHint: 'الأسهم للحركة · مسافة أو E للأخذ والوضع · F أو Shift للتقطيع والغسل',
    kitchenRecipesBtnLabel: 'الوصفات',
    kitchenRecipesModalTitle: 'كتاب الوصفات · 8 أطباق مغربية',
    kitchenRecipesModalSubtitle: 'المكونات، المواقد وأوقات الطهي',
    kitchenRecipesClose: 'إغلاق',
    kitchenRecipeChopTag: 'تقطيع',
    kitchenRecipeNoBurn: 'لا يحترق أبداً',
    kitchenRecipeOrLabel: 'أو',
    kitchenItemPlate: 'صحن نظيف',
    kitchenItemDirtyPlate: 'صحن متسخ',
    kitchenItemChoppedSuffix: 'مقطّع',
    kitchenItemBurntLabel: 'محترق',
    kitchenItemTaginePot: 'طاجين فخاري',
    kitchenItemCouscoussier: 'برمة الكسكس النحاسية',
    kitchenItemTeapot: 'براد أتاي فضي',
    kitchenItemExtinguisher: 'مطفأة الحريق',
    kitchenStationMajmar: 'مجمر الطاجين',
    kitchenStationCouscous: 'برمة الكسكس',
    kitchenStationGriddle: 'مقلاة المسمن والطاكوس',
    kitchenStationTeaBurner: 'كانون الأتاي',
    kitchenStationPizzaOven: 'فرن البيتزا بالحطب',
    kitchenStationCuttingBoard: 'لوح التقطيع',
    kitchenStationServingPass: 'نافذة التقديم',
    kitchenStationPlateStack: 'صحون نظيفة',
    kitchenStationDirtyReturn: 'صحون متسخة',
    kitchenStationSink: 'حوض الغسيل',
    kitchenStationTrash: 'سلة المهملات',
    kitchenStationCounter: 'طاولة التحضير',
    chatDropToHide: 'اسحب هنا للإخفاء',
    chatRestoreAria: 'إظهار المحادثة',
    kitchenWebglRecovering: 'جاري استعادة العرض 3D…',
    kitchenRulesTitle: 'قواعد · الكوزينة شاعلة!',
    kitchenRulesSubtitle: '1 إلى 4 لاعبين · مطبخ مغربي ثلاثي الأبعاد',
    kitchenRulesDesc1: 'خذ المكونات التسعة الطازجة (لحم، دجاج، خضار، عجين، نعناع، حبوب الشاي، سكر، صلصات وفرماج).',
    kitchenRulesDesc2: 'اطبخ على المجمر، البرمة، المقلاة (مسمن وطاكوس)، فرن البيتزا بالحطب أو كانون الأتاي (نعناع + شاي + سكر).',
    kitchenRulesDesc3: 'مرّر المكونات عبر الطاولة الوسطى وأبقِ مطفأة الحريق قريبة دائماً!',
    kitchenExtinguishLabel: 'إطفاء',
    kitchenGoBanner: 'يلا نطيبو!',
    kitchenTipShort: 'إكرامية',
    kitchenWrongDishToast: 'هذا الطبق غير مطلوب!',
    kitchenFireAlertPill: 'حريق! أحضر الطفاية!',
    kitchenFinal30sToast: 'آخر 30 ثانية!',
    kitchenEndSuccessTitle: 'نجح التحدي!',
    kitchenEndFailTitle: 'أُغلقت الكوزينة!',
    kitchenEndSubtitleSuccess: 'ضيوف الرياض استمتعوا بكل طبق مغربي!',
    kitchenEndSubtitleFail: 'بلغ الهدف الأول لتحصل على أول نجمة!',
    kitchenStatOrdersServed: 'الأطباق المقدمة',
    kitchenStatTotalScore: 'مجموع النقاط',
    kitchenStatExpiredOrders: 'طلبات فائتة',
    kitchenStatFiresExtinguished: 'حرائق مُطفأة',
    kitchenPlayAgainBtn: 'العب مجدداً',
    kitchenBackToSalonBtn: 'العودة للصالون',
    kitchenWaitingHostRematch: 'في انتظار المضيف لإعادة اللعب…',
    kitchenSquadLabel: 'فريق المطبخ',
    kitchenCoopSyncing: 'مزامنة المطبخ…',
    kitchenChefFallbackPrefix: 'الشاف',
    kitchenPreMatchTitle: 'إعداد تحدي الكوزينة',
    kitchenPreMatchSub: 'اختر المطبخ وشخصية الشاف',
    coopFreeModeLabel: 'وضع تعاوني · مجاني',
    kitchenChefGenderTitle: 'اختر شخصية الشاف',
    kitchenChefBoyLabel: 'شاف',
    kitchenChefGirlLabel: 'شافة',
    kitchenStakePayoutPreview: 'مضاعفة النجوم: 1★ ×1.15 · 2★ ×1.5 · 3★ ×2',
    kitchenFreeTipPreview: 'إكرامية مجانية: 1★ +15 · 2★ +30 · 3★ +45',
    kitchenCoinRewardLabel: 'مكافأة الخدمة',
    kitchenCoinLostStakeLabel: 'الرهان ضاع',
    kitchenJoystickAria: 'عصا تحريك الشاف',
    kitchenScoreboardBestScore: 'أعلى نتيجة',
    kitchenScoreboardDishes: 'أطباق',
    kitchenEndSubtitleFailPrefix: 'اجمع',
    kitchenEndSubtitleFailSuffix: 'نقطة لتحصل على أول نجمة!',
    kitchenMapSelectorLabel: 'المطبخ',
    kitchenMapRandom: 'عشوائي',
    kitchenMapLockedHint: '🔒 احصل على نجمة ★ واحدة في «{map}» لفتح هذا المطبخ!',
    kitchenMapRandomUnlockBadge: 'مطبخان',
    kitchenMapRandomLockedHint: '🔒 افتح مطبخين لتفعيل الوضع العشوائي!',
    kitchenMapUnlockedBanner: '🔓 تم فتح مطبخ جديد: {map}!',
    kitchenAllMapsMasteredBanner: '👑 أتقنت كل المطابخ الثلاثة!',
    kitchenNextMapBtn: 'المطبخ التالي',
    oneBodyBackToSalon: 'العودة إلى الصالون',
    oneBodyRoleEyes: 'العيون',
    oneBodyRoleLegs: 'الرجلين',
    oneBodyRoleHands: 'اليدين',
    oneBodyCctvRec: 'مباشر • CAM-01',
    oneBodyEyesStatus: 'كاميرا المراقبة · وجّه الرجلين بالصوت',
    oneBodyLegsControlsHint: 'الأسهم · عصا التحكم',
    oneBodyHandsNoObject: 'لا يوجد هدف قريب — اطلب من الرجلين التقدم',
    oneBodyStationLaserBox: 'لوحة الليزر',
    oneBodyStationKeypad: 'لوحة رمز الخزنة',
    oneBodyStationVaultLock: 'قفل الخزنة المصفّح',
    oneBodyStationDiamondCase: 'خزنة الماسة',
    oneBodyRulesTitle: 'قواعد · تلاتة فواحد',
    oneBodyRulesSubtitle: '2 إلى 3 لاعبين · سرقة تعاونية ثلاثية الأبعاد',
    oneBodyRuleEyesDesc: 'العيون تراقب المتحف ثلاثي الأبعاد بالكامل من الأعلى لتوجيه الفريق بالصوت.',
    oneBodyRuleLegsDesc: 'الرجلين تحرّك العميل في الظلام التام اعتماداً على التوجيه الصوتي واهتزاز الاصطدام بالجدران.',
    oneBodyRuleHandsDesc: 'اليدين تقترب تلقائياً من الأجهزة والخزنة بمجرد وصول العميل إلى مسافة قريبة.',
    oneBodyCoughBtn: 'سعال',
    oneBodyCoughBubble: '*كح!*',
    oneBodyAlertsLabel: 'تنبيهات',
    oneBodyAlertLaser: 'تم تفعيل الليزر!',
    oneBodyAlertGuard: 'كشفك الحارس!',
    oneBodyVaultCodeLabel: 'رمز الخزنة',
    oneBodyObjLasers: 'الليزر',
    oneBodyObjKeypad: 'الرمز',
    oneBodyObjLock: 'القفل',
    oneBodyObjDiamond: 'الماسة',
    oneBodyObjExit: 'المخرج',
    oneBodyStationSolved: 'تم اختراق الوحدة!',
    oneBodyWireTitle: 'قطع أسلاك الليزر',
    oneBodyWireHint: 'اقطع الأسلاك بهذا الترتيب',
    oneBodyWireCyan: 'سماوي',
    oneBodyWireRed: 'أحمر',
    oneBodyWireAmber: 'ذهبي',
    oneBodyWireEmerald: 'أخضر',
    oneBodyKeypadTitle: 'رمز الخزنة السري',
    oneBodyKeypadAskEyes: 'الرمز يظهر للعيون',
    oneBodyKeypadError: 'رمز خاطئ',
    oneBodySafeTitle: 'فتح القفل الميكانيكي',
    oneBodySafeHint: 'وجّه القرص نحو النقطة المضيئة',
    oneBodySafeLockBtn: 'تثبيت',
    oneBodyDiamondTitle: 'قص الزجاج بالليزر',
    oneBodyDiamondHint: 'تتبّع الدائرة أو اضغط للقص',
    oneBodyDiamondHoldBtn: 'اضغط لقص الزجاج',
    oneBodyDiamondGrabBtn: 'اسرق الماسة',
    oneBodyVaultOpenedToast: 'تم فتح الخزنة!',
    oneBodyLasersOffToast: 'تم تعطيل الليزر!',
    oneBodyDiamondStolenToast: 'تمت سرقة الماسة! اتجه للمخرج!',
    oneBodyExtractedTitle: 'نجحت عملية الهروب!',
    oneBodyExtractedSubtitle: 'الماسة في أمان. عملية سرقة مثالية!',
    oneBodyReplayBtn: 'إعادة اللعب',
    oneBodySwapAutoOn: '⚡ تلقائي: مفعل',
    oneBodySwapAutoOff: '⚡ تلقائي: متوقف',
    oneBodyShortCircuitWarnPrefix: '⚡ ماس كهربائي خلال',
    oneBodyNewRolePrefix: '⚡ دورك الجديد:',
    oneBodyVictoryTitle: 'نجحت السرقة!',
    oneBodyDefeatTitle: 'انتهى الوقت — تم القبض عليكم!',
    oneBodyGradeLabel: 'تقييم السرقة',
    oneBodyStatTimeLeft: 'الوقت المتبقي',
    oneBodyStatAlerts: 'التنبيهات',
    oneBodyStatSwaps: 'التبديلات',
    oneBodyChecklistTitle: 'تقدّم السرقة',
    oneBodyPlayAgainBtn: 'العب مجدداً',
    oneBodyObjectInRange: 'هدف قريب!',
    oneBodyWaitingForHost: 'في انتظار المضيف…',
    oneBodyLeaveMatchBtn: 'مغادرة',
    oneBodySyncingMission: 'جاري مزامنة المهمة…',
    oneBodyRoleCoPilot: 'مساعد',
    oneBodyRoleEyesHands: 'العيون + اليدان',
    oneBodyModeDuo: 'ثنائي',
    oneBodyModeTrio: 'ثلاثي',
    oneBodyKeypadClear: 'مسح',
    oneBodyKeypadOk: 'تأكيد',
    oneBodyRestoring3D: 'جاري استعادة المشهد ثلاثي الأبعاد…',
    oneBodyMapSelectorLabel: 'خريطة المهمة',
    oneBodyMapRandom: 'عشوائي',
    oneBodyMapLockedHint: '🔒 أنجِز «{map}» لفتح هذه الخريطة!',
    oneBodyMapRandomUnlockBadge: 'افتح خريطتين',
    oneBodyMapRandomLockedHint: '🔒 افتح خريطتين لتفعيل الوضع العشوائي!',
    oneBodyMapUnlockedBanner: '🔓 تم فتح خريطة جديدة: {map}!',
    oneBodyAllMapsMasteredBanner: '👑 أتممت كل الخرائط الخمس!',
    oneBodyNextMapBtn: 'الخريطة التالية ←',
    oneBodyPreMatchTitle: 'المهمة: اختر الخريطة',
    oneBodyPreMatchSub: 'يختار المضيف الخريطة قبل بدء التسلل.',
    oneBodyVaultRewardLabel: 'مكافأة الخزنة',
    oneBodyFreeBonusLabel: 'مكافأة الماسة',
    oneBodyStakeLostLabel: 'تم خسارة الرهان في الخزنة',
    oneBodyBestGradeShort: 'أفضل',
    oneBodyBestTimeShort: 'الوقت',
    oneBodyCameraSwitcherAria: 'مبدّل الكاميرا',
    oneBodyDuoSwitcherAria: 'التبديل بين العيون واليدين',
    oneBodyAgentFallbackName: 'عميل',
  },
};

/**
 * Localized default seat names when user leaves the welcome name input blank:
 * FR: Joueur 1..4 | EN: Player 1..4 | AR: لاعب 1..4
 */
export function getDefaultPlayerName(seatIndex: number, lang: Language): string {
  const num = Math.max(1, Math.min(4, Math.floor(seatIndex) + 1));
  if (lang === 'fr') return `Joueur ${num}`;
  if (lang === 'ar') return `لاعب ${num}`;
  return `Player ${num}`;
}

export function getDefaultAiName(aiSlotIndex: number, lang: Language): string {
  const namesByLang: Record<Language, readonly string[]> = {
    fr: ['Camille IA', 'Léo IA', 'Nora IA'],
    en: ['Camille AI', 'Leo AI', 'Nora AI'],
    ar: ['كميل ذكاء', 'ليو ذكاء', 'نورا ذكاء'],
  };
  const list = namesByLang[lang];
  return list[aiSlotIndex % list.length];
}

export function getLocalizedTokenName(token: MonopolyTokenId, lang: Language): string {
  const map: Record<Language, Record<MonopolyTokenId, string>> = {
    fr: { hat: 'Chapeau', car: 'Voiture', dog: 'Chien', ship: 'Navire' },
    en: { hat: 'Top Hat', car: 'Race Car', dog: 'Terrier', ship: 'Ship' },
    ar: { hat: 'قبعة', car: 'سيارة', dog: 'كلب', ship: 'سفينة' },
  };
  return map[lang][token];
}

export function getLocalizedColorName(color: ParchisiColor, lang: Language): string {
  const map: Record<Language, Record<ParchisiColor, string>> = {
    fr: { red: 'Rouge', green: 'Vert', yellow: 'Jaune', blue: 'Bleu' },
    en: { red: 'Red', green: 'Green', yellow: 'Yellow', blue: 'Blue' },
    ar: { red: 'الأحمر', green: 'الأخضر', yellow: 'الأصفر', blue: 'الأزرق' },
  };
  return map[lang][color];
}

export function getLocalizedMonopolyGroupName(group: MonopolyColorGroup, lang: Language): string {
  const map: Record<Language, Record<MonopolyColorGroup, string>> = {
    fr: {
      brown: 'Marron',
      light_blue: 'Bleu Ciel',
      pink: 'Rose',
      orange: 'Orange',
      red: 'Rouge',
      yellow: 'Jaune',
      green: 'Vert',
      dark_blue: 'Bleu Nuit',
    },
    en: {
      brown: 'Brown',
      light_blue: 'Light Blue',
      pink: 'Pink',
      orange: 'Orange',
      red: 'Red',
      yellow: 'Yellow',
      green: 'Green',
      dark_blue: 'Dark Blue',
    },
    ar: {
      brown: 'بني',
      light_blue: 'سماوي',
      pink: 'وردي',
      orange: 'برتقالي',
      red: 'أحمر',
      yellow: 'أصفر',
      green: 'أخضر',
      dark_blue: 'كحلي',
    },
  };
  return map[lang][group];
}

export function getLocalizedDiceSkinLabel(skin: DiceSkin, lang: Language): string {
  const dict = TRANSLATIONS[lang];
  if (skin === 'girly') return dict.diceSkinGirly;
  if (skin === 'golden') return dict.diceSkinGolden;
  return dict.diceSkinSimple;
}

export function getSoloAiReplies(lang: Language): readonly string[] {
  if (lang === 'fr') {
    return ['Bien joué ! 🎲', 'À toi de jouer !', 'C’est serré sur le plateau !', 'Super coup !'];
  }
  if (lang === 'ar') {
    return ['أحسنت اللعب! 🎲', 'دورك الآن!', 'المنافسة مشتعلة على اللوحة!', 'حركة رائعة!'];
  }
  return ['Nice move! 🎲', 'Your turn!', 'Close match on the board!', 'Great roll!'];
}

export function getLocalizedMirageRelicName(cardType: MirageCardType | MirageRelicType, lang: Language): string {
  const dict = TRANSLATIONS[lang];
  if (cardType === 'sun') return dict.mirageRelicSun;
  if (cardType === 'moon') return dict.mirageRelicMoon;
  if (cardType === 'star') return dict.mirageRelicStar;
  return dict.mirageRelicCrown;
}

export function getLocalizedMirageMaskLabel(mask: MirageMaskId, lang: Language): { name: string; sub: string } {
  const dict = TRANSLATIONS[lang];
  if (mask === 'cobra') return { name: dict.mirageMaskCobra, sub: dict.mirageMaskCobraSub };
  if (mask === 'lion') return { name: dict.mirageMaskLion, sub: dict.mirageMaskLionSub };
  if (mask === 'phoenix') return { name: dict.mirageMaskPhoenix, sub: dict.mirageMaskPhoenixSub };
  return { name: dict.mirageMaskFalcon, sub: dict.mirageMaskFalconSub };
}

export function getLocalizedMirageWaitingText(name: string, lang: Language): string {
  if (lang === 'fr') return `Au tour de ${name}…`;
  if (lang === 'ar') return `دور ${name}…`;
  return `${name}'s turn…`;
}

export function getMirageQuickBluffChips(lang: Language): readonly string[] {
  if (lang === 'fr') {
    return [
      '100% vrai, promis 😇',
      'KEDBA ! Tu bluffes 🤨',
      'Regarde mes cartes 👀',
      'Ose appuyer sur KEDBA 😈',
      'C’est une Couronne 👑',
    ];
  }
  if (lang === 'ar') {
    return [
      'صادق 100% أعدك 😇',
      'كذبة! أنت تخدعنا 🤨',
      'راقب حركتي القادمة 👀',
      'تجرّأ واضغط كذبة 😈',
      'لدي تاج ملكي 👑',
    ];
  }
  return [
    '100% truth, trust me 😇',
    'KEDBA! You’re bluffing 🤨',
    'Watch this move 👀',
    'Dare to slam KEDBA 😈',
    'Royal Crown energy 👑',
  ];
}

export function getMirageAiBluffLines(lang: Language): readonly string[] {
  if (lang === 'fr') {
    return [
      'Promis, ce sont les bonnes reliques 😇',
      'Tu oses vraiment crier KEDBA ? 🤨',
      'Regarde-moi bien… je ne bluffe jamais 😎',
      'J’ai un très bon jeu sur cette manche 😈',
    ];
  }
  if (lang === 'ar') {
    return [
      'أعدك أنها الرموز الصحيحة تماماً 😇',
      'هل تجرؤ فعلاً على قول كذبة؟ 🤨',
      'أنا لا أخدع أبداً في هذه الجولة 😎',
      'لدي أوراق ممتازة اليوم 😈',
    ];
  }
  return [
    'Swear on my Royal Seal, total truth 😇',
    'Are you really gonna slam KEDBA? 🤨',
    'Read my poker face… pure truth 😎',
    'Feeling very lucky this round 😈',
  ];
}

export function getLocalizedHez2SuitName(suit: Hez2Suit, lang: Language): string {
  const map: Record<Language, Record<Hez2Suit, string>> = {
    fr: {
      dheb: 'Dheb (Or)',
      kbas: 'Kbas (Coupes)',
      sif: 'Sif (Épées)',
      zrawet: 'Zrawet (Bâtons)',
    },
    en: {
      dheb: 'Coins',
      kbas: 'Cups',
      sif: 'Swords',
      zrawet: 'Clubs',
    },
    ar: {
      dheb: 'ذهب',
      kbas: 'كباس',
      sif: 'سيف',
      zrawet: 'زراوط',
    },
  };
  return map[lang][suit];
}

/**
 * Full authentic Moroccan Carta suit labels for the Hez 2 Wish Picker & Wished Suit badge
 * (Dheb / Hrawa / Syoufa / Koubass in FR/EN and Arabic).
 */
export function getLocalizedHez2CartaSuitLabel(suit: Hez2Suit, lang: Language): string {
  const map: Record<Language, Record<Hez2Suit, string>> = {
    fr: {
      dheb: 'Dheb • Or',
      zrawet: 'Hrawa • Bâtons',
      sif: 'Syoufa • Épées',
      kbas: 'Koubass • Coupes',
    },
    en: {
      dheb: 'Dheb • Coins',
      zrawet: 'Hrawa • Clubs',
      sif: 'Syoufa • Swords',
      kbas: 'Koubass • Cups',
    },
    ar: {
      dheb: 'الذهب',
      zrawet: 'الهراوة',
      sif: 'السيوف',
      kbas: 'الكباس',
    },
  };
  return map[lang][suit];
}

export function getLocalizedHez2PlaceBadge(place: number, lang: Language): string {
  if (lang === 'fr') {
    if (place === 1) return '🥇 1er';
    if (place === 2) return '🥈 2e';
    if (place === 3) return '🥉 3e';
    return '4e';
  }
  if (lang === 'ar') {
    if (place === 1) return '🥇 الأول';
    if (place === 2) return '🥈 الثاني';
    if (place === 3) return '🥉 الثالث';
    return 'الرابع';
  }
  if (place === 1) return '🥇 1st';
  if (place === 2) return '🥈 2nd';
  if (place === 3) return '🥉 3rd';
  return '4th';
}

export function formatHez2ActionToast(toast: Hez2ActionToast, lang: Language): string {
  const name = toast.actorName;
  const amount = toast.amount ?? 1;
  const suitLabel = toast.suit ? getLocalizedHez2SuitName(toast.suit, lang) : '';

  if (lang === 'fr') {
    switch (toast.kind) {
      case 'attack_7':
        return `${name} cumule +${amount} !`;
      case 'attack_6':
        return `${name} cumule +${amount} !`;
      case 'draw_penalty':
        return `${name} pioche +${amount} cartes !`;
      case 'draw_one':
        return `${name} pioche 1 carte.`;
      case 'skip_2':
        return toast.targetName
          ? `${name} fait passer ${toast.targetName} !`
          : `${name} saute un tour !`;
      case 'wish_suit':
        return `${name} choisit ${suitLabel} !`;
      case 'player_finished':
        return `${name} termine ${getLocalizedHez2PlaceBadge(toast.place ?? 1, 'fr')} !`;
      case 'deck_reshuffled':
        return `Pioche mélangée · ${name} pioche 1 carte.`;
      case 'round_over':
        return `${name} termine la manche !`;
    }
  }

  if (lang === 'ar') {
    switch (toast.kind) {
      case 'attack_7':
        return `${name} يراكم +${amount}!`;
      case 'attack_6':
        return `${name} يراكم +${amount}!`;
      case 'draw_penalty':
        return `${name} يسحب +${amount} أوراق!`;
      case 'draw_one':
        return `${name} سحب ورقة واحدة.`;
      case 'skip_2':
        return toast.targetName
          ? `${name} تجاوز دور ${toast.targetName}!`
          : `${name} تجاوز الدور التالي!`;
      case 'wish_suit':
        return `${name} اختار ${suitLabel}!`;
      case 'player_finished':
        return `${name} أنهى في المركز ${getLocalizedHez2PlaceBadge(toast.place ?? 1, 'ar')}!`;
      case 'deck_reshuffled':
        return `تم خلط الأوراق · ${name} سحب ورقة.`;
      case 'round_over':
        return `${name} أنهى الجولة!`;
    }
  }

  switch (toast.kind) {
    case 'attack_7':
      return `${name} stacked +${amount}!`;
    case 'attack_6':
      return `${name} stacked +${amount}!`;
    case 'draw_penalty':
      return `${name} drew +${amount} cards!`;
    case 'draw_one':
      return `${name} drew 1 card.`;
    case 'skip_2':
      return toast.targetName ? `${name} skipped ${toast.targetName}!` : `${name} skipped a turn!`;
    case 'wish_suit':
      return `${name} wished ${suitLabel}!`;
    case 'player_finished':
      return `${name} finished ${getLocalizedHez2PlaceBadge(toast.place ?? 1, 'en')}!`;
    case 'deck_reshuffled':
      return `Deck reshuffled · ${name} drew 1 card.`;
    case 'round_over':
      return `${name} finished the round!`;
  }
}



