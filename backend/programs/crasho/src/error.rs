use anchor_lang::prelude::*;

#[error_code]
pub enum CrashoError {
    #[msg("Only the admin can do this")]
    Unauthorized,
    #[msg("Only the matchmaker host can do this")]
    NotHost,
    #[msg("The room is not in the right state for this")]
    WrongStatus,
    #[msg("A room seats 1 to 8 humans")]
    BadSeats,
    #[msg("This signer can't act for this seat (wallet or a valid session key)")]
    NotYourSeat,
    #[msg("Too far: that move is faster than you can run")]
    TooFast,
    #[msg("You are too far away")]
    TooFar,
    #[msg("Your hands are full")]
    HandsFull,
    #[msg("You are not carrying anything")]
    NothingCarried,
    #[msg("Your base has no free pad")]
    BaseFull,
    #[msg("That pad or listing is empty")]
    Empty,
    #[msg("The Rug Vault door is shut: someone has to stand on the plate")]
    VaultShut,
    #[msg("That base is locked")]
    Locked,
    #[msg("Too early: shields are up")]
    Shielded,
    #[msg("Hold the yoink a bit longer")]
    HoldLonger,
    #[msg("No yoink in progress")]
    NoYoink,
    #[msg("You can't rob yourself")]
    SelfRob,
    #[msg("Diamond Lock is cooling down")]
    LockCooldown,
    #[msg("Not enough Wen")]
    Broke,
    #[msg("Already maxed out")]
    Maxed,
    #[msg("Send It takes 2, 5 or 10")]
    BadLeverage,
    #[msg("That brainrot is already sent")]
    AlreadySent,
    #[msg("No fresh live price for that coin (market closed?)")]
    NoPrice,
    #[msg("Not liquidated")]
    NotLiquidated,
    #[msg("The price account is not the right MagicBlock oracle feed")]
    FeedMismatch,
    #[msg("The price account can't be read")]
    FeedInvalid,
    #[msg("A VRF request is already in flight")]
    VrfInflight,
    #[msg("Wrong VRF queue")]
    InvalidQueue,
    #[msg("Only the keeper's scheduled crank can tick a room")]
    NotScheduler,
    #[msg("Wrong avatar account")]
    WrongAvatar,
    #[msg("No rollup validator pinned")]
    NoValidator,
    #[msg("The match hasn't reached its bell yet")]
    NotOver,
    #[msg("That player doesn't carry anything of yours")]
    NothingToTag,
    #[msg("Wrong profile account")]
    WrongProfile,
    #[msg("That is not this seat's Home")]
    WrongHome,
    #[msg("That Home is already in another room")]
    HomeBusy,
    #[msg("Stand on that spot's floor")]
    WrongFloor,
    #[msg("That floor isn't built yet")]
    NotBuilt,
    #[msg("Owned for good: hold-to-own makes it steal-proof")]
    OwnedForGood,
    #[msg("Someone else is already lifting that one")]
    Claimed,
    #[msg("You are already holding a yoink")]
    AlreadyHolding,
    #[msg("That brainrot isn't reserved for you")]
    NotYours,
    #[msg("Only at your own Home")]
    NotAtHome,
    #[msg("You can't climb there (one level per step; floors only in a base, level 4 only on a green candle)")]
    BadLevel,
    #[msg("Send It is cooling down (120 s after the last one ended)")]
    SendItCooldown,
    #[msg("The room's private secret isn't sealed and VRF-seeded yet")]
    SecretNotReady,
    #[msg("Stand at the Pawn Shop counter")]
    NotAtShop,
    #[msg("Moonswap takes three distinct settled copies of one tier, Common to Epic")]
    BadSwap,
    #[msg("No Airdrop due yet")]
    NotDue,
    #[msg("That copy is already insured")]
    AlreadyInsured,
    #[msg("The next Cycle card isn't met: banked Wen and every listed copy, settled")]
    CardNotMet,
    #[msg("You were swept. Wait 1.2 seconds to move.")]
    SweptStun,
    #[msg("Wait a quarter second between grabs.")]
    GrabCooldown,
    #[msg("Tagged! Wait eight seconds before trying this Home again.")]
    Rehold,
    #[msg("This scheduled tick has already run.")]
    ReplayedTick,
    #[msg("Wrong or missing season Week.")]
    WrongWeek,
    #[msg("Three bot steals banked today. Raid a human or come back at UTC midnight.")]
    BotQuota,
    #[msg("This Owned copy is unavailable or has already been claimed. Refresh My Base.")]
    ClaimUnavailable,
}
