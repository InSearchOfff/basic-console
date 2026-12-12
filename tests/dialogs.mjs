// Ответы игрока для проверки внешнего листинга Jumping Balls из архива Roug.
export const listingHash = "8a3e4898dc6665afd0e0dc90d2f0c73558d95a2647b34bbd39c4f79b190994f9";

const solution = [
  "4,5", "6,4", "7,6", "5,7", "3,5", "2,3",
  "4,2", "6,4", "8,6", "9,8", "7,9", "5,7",
  "3,5", "1,3", "2,1", "4,2", "6,4", "8,6",
  "7,8", "5,7", "3,5", "4,3", "6,4", "5,6",
];

export const dialogs = [
  {
    id: "win",
    description: "Победа за 24 хода без инструкции",
    input: ["N", ...solution, "N"],
    expectedHash: "485fe873d896fb853e39d4279349c359bdd553f758fe1dcebd31f2e080e1307e",
  },
  {
    id: "invalid",
    description: "Инструкция, ошибки хода и повтор ввода перед победой",
    input: ["Y", "0,5", "1,2", "5,4", "bad,5", "4", "5,6", ...solution.slice(1), "N"],
    expectedHash: "7339fa03f953c4146c02efff87736414f858c943e2bd7caaaaff07107b8e7160",
  },
  {
    id: "replay",
    description: "Две победы в одном процессе с подтверждением повтора",
    input: ["N", ...solution, "Y", ...solution, "N"],
    expectedHash: "8a8038b8cb926f031909de239c0797f5998f6511875a91810df75ddc00f56f76",
  },
];
