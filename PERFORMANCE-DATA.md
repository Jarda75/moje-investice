# Výkonnost portfolia – datový kontrakt v1

Data jsou soukromá, ukládají se pouze do autorizované zálohy / cloudu (extensions.performanceV1), nikdy do veřejného repozitáře. Tento commit nezapisuje do cloudu.

- series: pole objektů {scope, currency, basis:"net", coverage:"complete", rows}.
- scope: "all" pro všechny evidované investiční účty, nebo přesné ID účtu. currency: CZK pro souhrn, jinak měna účtu. Souhrn musí zahrnovat všechny účty v dohodnutém rozsahu, hotovost, CFD pokud jsou součástí účtu, a historické FX.
- rows: každý kalendářní den {day:"YYYY-MM-DD",start,end,flows:[{before,after,amount}]} v měně řady. Start = minulý denní závěr, end = dnešní závěr. U neobchodních dnů se použije doložené ocenění (např. přenesený závěr, pokud nedošlo ke změně). Každý externí tok musí mít skutečné ocenění bezprostředně před a po, amount kladný pro vklad, záporný pro výběr. Chronologické pořadí toků. Výnosy z dividend, daně, obchody a poplatky nejsou externí toky. Interní převody v rámci scope se eliminují. Prázdné flows znamená potvrzenou absenci toků. coverage complete až po ověření úplnosti celé řady. Nepoužívat přibližné denní stavy jako přesná ocenění v okamžiku toku. Po úplném vyčerpání kapitálu začít novou řadu.
- benchmarks: pole {id:"sp500"|"ndx100"|"msciworld",currency,basis:"net-total-return",coverage:"complete",rows:[{day,ret}]} s denními desetinnými výnosy, v měně řady včetně historické FX konverze. Žádné nahrazování cenovým indexem. Všechny dny porovnávané řady musí být dostupné; dny bez změny výslovně 0.
- Denní faktor = (ocenění před tokem / předchozí základ) pro každý tok, poté závěrečné ocenění / základ po posledním toku. TWR řetězí faktory. Max drawdown se měří z denních řetězených hodnot, ne z korunových zůstatků ani intradenně.
- Měsíční, čtvrtletní a roční výsledky označují neúplná období. Rok 2026 v souhrnné kartě vyžaduje všech 365 dní.
- Současné váhy jsou pouze z dostupných oceněných kladných pozic; nejsou historickou atribucí. Atribuce vyžaduje historii pozic, obchodů, ocenění a výplat v odpovídajících obdobích; není zatím implementována.
- Historická data ani importér se v této verzi nedoplňují. Stávající investmentHistory obsahuje jiné metriky a nesmí se použít jako TWR.
