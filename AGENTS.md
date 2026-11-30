# Instruktioner för Trailbound

## Automatiserade tester

- Sätt en tidsgräns för varje automatiserat test och för hela testkörningen.
- Avsluta alltid testwebbläsare och lokala testservrar som du har startat. Lägg städningen i `finally` eller motsvarande så att den körs också vid fel, avbrott och överskriden tidsgräns. Städningen måste kunna köras även om själva testet behöver avbrytas.
- Spåra testprocessernas PID:er och portar. Verifiera efteråt att processerna, inklusive eventuella barnprocesser, har avslutats och att testportarna är stängda. Begränsa städningen till processer som hör till testkörningen.
- Använd hårdvaruaccelererad rendering när det fungerar. Använd mjukvarurendering bara när den är nödvändig och håll då testkörningen kort.

## Spelets prestanda

- Pausa kontinuerlig rendering när spelet är inaktivt, till exempel på start- och målskärmen, vid paus och när fliken är dold. Rita om stillastående vyer vid behov, till exempel när storleken ändras. Återuppta renderingen när spelet blir aktivt och fliken är synlig.
- Utgå från utvecklingsdatorns Intel Core i5-3470, GeForce GTX 1050 Ti och 16 GB RAM när du väljer grafikinställningar och planerar lokala tester.

## Bakgrund

En Chrome-testinstans blev kvar efter ett lokalt test och fortsatte att rendera spelets startskärm i bakgrunden. Eftersom testet använde mjukvarurendering fick processorn sköta grafiken, vilket gjorde datorn långsam.
