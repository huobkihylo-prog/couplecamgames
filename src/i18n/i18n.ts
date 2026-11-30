import type { DiceSkin, Language, ParchisiColor } from '../types/duoplay';
import type { MonopolyColorGroup, MonopolyTokenId } from '../game/monopolyTypes';

export interface TranslationDictionary {
  langName: string;
  dir: 'ltr' | 'rtl';
  // Global / Brand / Toolbar
  brandName: string;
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
  micUnavailableHint: string;
  micDeniedHint: string;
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
  // Error Boundary & Reconnect
  errorBoundaryTitle: string;
  errorBoundarySub: string;
  reconnectingTitle: string;
}

export const TRANSLATIONS: Record<Language, TranslationDictionary> = {
  fr: {
    langName: 'Français',
    dir: 'ltr',
    brandName: 'TitritGames',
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
    roomMenuSubtitle: 'Jusqu’à 4 joueurs au micro. L’hôte choisit Parcheesi ou Monopoly.',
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
    tapToHearPartner: 'Appuie pour activer le son vocal',
    micUnavailableHint: 'Micro indisponible sur cet appareil — tu peux toujours entendre et discuter.',
    micDeniedHint: 'Micro refusé — autorise le micro dans ton navigateur pour parler.',
    soloWelcomeChat: 'Prêt pour une partie de Parcheesi ou de Monopoly ?',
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
    throwableRose: 'Rose',
    throwableConfetti: 'Confettis',
    throwablePillow: 'Oreiller',
    throwableCrown: 'Couronne',
    throwableTomato: 'Tomate',
    sfxDrumroll: 'Roulement de tambour',
    sfxTrombone: 'Trombone triste',
    sfxApplause: 'Applaudissements',
    sfxChaching: 'Cha-Ching',
    sfxEvillaugh: 'Rire malicieux',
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
    errorBoundaryTitle: 'Oups, une erreur est survenue',
    errorBoundarySub: 'Ton salon, ton micro et le chat restent connectés.',
    reconnectingTitle: 'Reconnexion au salon en cours…',
  },
  en: {
    langName: 'English',
    dir: 'ltr',
    brandName: 'TitritGames',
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
    roomMenuSubtitle: 'Up to 4 players on voice. The host picks Parcheesi or Monopoly.',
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
    tapToHearPartner: 'Tap to enable voice audio',
    micUnavailableHint: 'Microphone unavailable on this device — you can still listen and chat.',
    micDeniedHint: 'Microphone denied — allow mic access in your browser to speak.',
    soloWelcomeChat: 'Ready for a match of Parcheesi or Monopoly?',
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
    errorBoundaryTitle: 'Oops, something went wrong',
    errorBoundarySub: 'Your room, voice call, and chat remain connected.',
    reconnectingTitle: 'Reconnecting to your room…',
  },
  ar: {
    langName: 'العربية',
    dir: 'rtl',
    brandName: 'TitritGames',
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
    roomMenuSubtitle: 'حتى 4 لاعبين بالصوت. يختار المضيف بارشيسي أو مونوبولي.',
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
    tapToHearPartner: 'اضغط لتشغيل الصوت',
    micUnavailableHint: 'الميكروفون غير متاح على هذا الجهاز — يمكنك الاستماع والدردشة.',
    micDeniedHint: 'تم رفض الميكروفون — اسمح بالوصول في المتصفح للتحدث.',
    soloWelcomeChat: 'هل أنت مستعد لمباراة بارشيسي أو مونوبولي؟',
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
    throwableRose: 'وردة',
    throwableConfetti: 'قصاصات احتفال',
    throwablePillow: 'وسادة',
    throwableCrown: 'تاج',
    throwableTomato: 'طماطم',
    sfxDrumroll: 'قرع الطبول',
    sfxTrombone: 'ترومبون حزين',
    sfxApplause: 'تصفيق',
    sfxChaching: 'رنين النقود',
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
    errorBoundaryTitle: 'عذراً، حدث خطأ غير متوقع',
    errorBoundarySub: 'تبقى غرفتك والمكالمة الصوتية والدردشة متصلة.',
    reconnectingTitle: 'جارٍ إعادة الاتصال بالغرفة…',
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

