require('../tools/t.cjs').run(async T=>{await T.p.waitForTimeout(2500);await T.shot('home');await T.open('p64');await T.shot('ed');
 for(const [l,n] of [['Recadrer','crop'],['Réglages','adj'],['Filtres','looks'],['Effets','fx']]){await T.tool(l);await T.p.waitForTimeout(2500);await T.shot(n);await T.p.click('.phead .ibtn');await T.p.waitForTimeout(200)}})
