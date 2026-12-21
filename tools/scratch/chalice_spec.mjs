import { writeFileSync } from 'node:fs';
const A = 'src/items/artifactActions.ts', W = 'src/scenes/dungeon/hero/weaponSpellsGear.ts';
const spec = {
[A]: [
["\tchooseSpellbookScroll?(regularId: string, exoticId: string, onPick: (exotic: boolean) => void): void;\n}",
 "\tchooseSpellbookScroll?(regularId: string, exoticId: string, onPick: (exotic: boolean) => void): void;\n\t/** `hero.shielding()`: the barrier pool `ChaliceOfBlood`'s death-chance estimate adds to HP. */\n\theroShielding?(): number;\n\t/** `ChaliceOfBlood`'s `WndOptions` (`prick_warn`/`yes`/`no`): shows the damage range and death chance, calls `onYes` on confirm. */\n\tconfirmChalicePrick?(minDmg: number, maxDmg: number, deathChancePercent: string, onYes: () => void): void;\n}"],
[" * Real Java also shows a `WndOptions`\n * confirmation naming the exact death chance before pricking; this port has no equivalent\n * computed-odds confirmation window (matching every other \"use item on self\" action here that\n * skips Java's own modal) and pricks immediately. The passive",
 " * Like Java, a `prick_warn` confirmation first names the damage range and the death chance\n * (`(max - (HP + shield)) / (max - min)` eased by a squared curve either side of 0.5); the prick runs only on \"yes\".\n * A scene without the confirmation hook pricks immediately. The passive"],
["\tconst damage = Math.max(1, Random.normalRange(minDmg, maxDmg) - scene.rollHeroArmorDR());\n\tscene.say(t('items.artifacts.chaliceofblood.onprick'), 'warning');\n\tif (scene.applyHeroDamage(damage, () => scene.say(t('items.artifacts.chaliceofblood.ondeath'), 'negative'))) return;\n\tchalice.level = level + 1;\n}",
 "\tconst prick = (): void => {\n\t\tconst damage = Math.max(1, Random.normalRange(minDmg, maxDmg) - scene.rollHeroArmorDR());\n\t\tscene.say(t('items.artifacts.chaliceofblood.onprick'), 'warning');\n\t\tif (scene.applyHeroDamage(damage, () => scene.say(t('items.artifacts.chaliceofblood.ondeath'), 'negative'))) return;\n\t\tchalice.level = level + 1;\n\t};\n\tif (!scene.confirmChalicePrick) { prick(); return; }\n\tconst totalHp = scene.hero.hp + (scene.heroShielding?.() ?? 0);\n\tlet deathChance = 0;\n\tif (totalHp < maxDmg) {\n\t\tdeathChance = (maxDmg - totalHp) / (maxDmg - minDmg);\n\t\tif (deathChance < 0.5) deathChance = (2 * deathChance) ** 2 / 2;\n\t\telse if (deathChance < 1) deathChance = 1 - (2 * (1 - deathChance)) ** 2 / 2;\n\t\telse deathChance = 1;\n\t}\n\tscene.confirmChalicePrick(minDmg, maxDmg, String(Math.round(10000 * deathChance) / 100), prick);\n}"],
],
[W]: [
["\t\t\tchooseSpellbookScroll: (regularId, exoticId, onPick) =>",
 "\t\t\theroShielding: () => this.heroShieldPoolTotal(),\n\t\t\tconfirmChalicePrick: (minDmg, maxDmg, chance, onYes) => showConfirmWindow(this.gameWindows, this.itemDisplayName('chalice', true),\n\t\t\t\tt('items.artifacts.chaliceofblood.prick_warn', { 0: minDmg, 1: maxDmg, 2: chance }).replace(/_/g, ''),\n\t\t\t\tt('items.artifacts.chaliceofblood.yes'), t('items.artifacts.chaliceofblood.no'), onYes),\n\t\t\tchooseSpellbookScroll: (regularId, exoticId, onPick) =>"],
]};
writeFileSync('tools/scratch/chalice_spec.json', JSON.stringify(spec));
