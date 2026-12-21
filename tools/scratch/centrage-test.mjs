// tools/scratch/centrage-test.mjs
// Script pour ajouter des objets à l'inventaire et vérifier leur centrage
export default async (game) => {
    // Ajouter des objets à l'inventaire
    await game.eval("scene.hero.inventory.add('golden_key');");
    await game.eval("scene.hero.inventory.add('iron_key');");
    await game.eval("scene.hero.inventory.add('stoneOfAugmentation');");
    
    // Ouvrir l'inventaire
    await game.eval("scene.openInventory();");
    
    // Prendre une capture d'écran
    await game.screenshot("tools/scratch/centrage-test.png");
    
    // Vérifier les erreurs dans la console
    const errors = await game.consoleErrors();
    if (errors.length > 0) {
        throw new Error(`Erreurs dans la console : ${errors.join('\n')}`);
    }
};