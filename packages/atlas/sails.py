# python sails.py — маски парусов: из assets/sprites/ship-<вид>.webp делает ship-<вид>-sail.webp того же размера.
# В маске: прозрачность — где краска державы, красный — свет и складки ткани (204 = полный цвет), зелёный — светлый крест на парусе.
# Новый корабль: добавь ему строку в SHIPS и запись ship-<вид>-sail в sprites.json. Точки — в пикселях картинки.
import cv2
import numpy as np
from PIL import Image

# under — нижний край парусов слева направо, всё выше него ищется как ткань; more — парус отдельно;
# flags — прямоугольники красных флагов и труб; cross — красные кресты; cloth — где ткань рыжая, как дерево; band — пояс на серой трубе.
SHIPS = {
    'carrack': dict(under=[(50,104),(100,121),(103,121),(97,157),(110,151),(160,138),(164,138),(156,174),(175,164),(215,153),(232,142),(272,100)],
                    flags=[(185,33,201,50)], cross=[(186,104,218,146)], cloth=[(97,80,162,156)]),
    'galleon': dict(under=[(58,40),(62,99),(96,113),(90,147),(110,133),(155,125),(152,164),(170,154),(210,146),(226,132),(240,60)],
                    more=[(222,183),(262,165),(266,175),(258,195),(220,207),(227,200),(227,185)],
                    flags=[(119,3,143,31),(182,29,204,52),(26,56,48,81)], cross=[(113,73,148,118),(183,100,213,141)], cloth=[(92,72,158,146)]),
    'fluyte': dict(under=[(49,104),(105,126),(99,154),(115,148),(164,138),(168,138),(160,178),(175,168),(218,154),(230,130),(250,90)],
                   flags=[(129,4,151,31),(189,48,210,71)]),
    'trader': dict(under=[(38,107),(90,121),(94,121),(88,151),(110,144),(146,138),(150,138),(141,178),(160,168),(203,159),(206,168),(236,177),(262,177),(215,80)],
                   flags=[(121,4,137,25)], cloth=[(88,100,150,150),(200,118,262,177)]),
    'indiaman': dict(under=[(45,60),(52,98),(56,100),(55,129),(75,121),(92,118),(88,151),(105,147),(148,137),(145,166),(165,159),(200,151),(201,159),(243,167),(262,163)],
                     flags=[(119,3,137,22),(177,22,194,42),(23,64,42,84)]),
    'clipper': dict(under=[(22,98),(60,112),(50,139),(70,133),(100,129),(104,128),(97,155),(115,147),(150,143),(155,141),(149,171),(165,163),(205,155),(212,156),(213,164),(244,176),(262,173)],
                    flags=[(111,12,128,29)]),
    'frigate': dict(under=[(40,119),(60,122),(78,126),(80,105),(98,105),(90,161),(110,153),(155,145),(157,145),(151,183),(165,173),(203,165),(206,173),(240,183),(262,177)],
                    flags=[(121,1,140,19),(24,87,42,110)]),
    'shipOfTheLine': dict(under=[(40,112),(58,113),(59,140),(75,135),(92,129),(87,156),(110,146),(145,139),(148,139),(141,181),(165,171),(208,161),(210,171),(242,181),(262,176)],
                          flags=[(117,2,135,21),(174,23,189,40),(18,76,37,98)]),
    'sloop': dict(under=[(46,89),(98,112),(100,119),(150,129),(157,129),(160,134),(190,140),(212,140)], flags=[(134,3,153,26)]),
    'steamship': dict(dark=.1, under=[(26,80),(75,96),(88,96),(82,116),(100,109),(121,101),(121,87),(139,87),(140,140),(160,131),(189,125),(225,152),(246,148)],
                      flags=[(111,1,126,15),(165,25,181,39),(13,55,30,73)]),
    'ironclad': dict(flags=[(29,55,42,70)], band=[(142,85),(149,87),(157,85),(157,106),(149,108),(142,106)]),
    'raider': dict(flags=[(15,59,31,80),(124,84,141,121)]),
}
step = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)

def mask(name, ship):
    rgba = np.asarray(Image.open(f'assets/sprites/ship-{name}.webp').convert('RGBA')).astype(np.float32)
    h, w = rgba.shape[:2]
    r, g, b, a = [rgba[..., i] / 255 for i in range(4)]
    light, top = .3 * r + .59 * g + .11 * b, rgba[..., :3].max(2) / 255
    dull = 1 - (rgba[..., :3].min(2) / 255) / np.maximum(top, .01)
    def area(points):
        m = np.zeros((h, w), np.uint8)
        cv2.fillPoly(m, [np.int32(points)], 1)
        return m.astype(np.float32)
    def boxes(key):
        m = np.zeros((h, w), np.float32)
        for x0, y0, x1, y1 in ship.get(key, []): m[y0:y1, x0:x1] = 1
        return m
    red = step(r - g, .14, .26) * step(dull, .42, .55)
    cover, shade, cross = np.zeros((3, h, w), np.float32)
    if 'under' in ship:
        zone = area([(0, 0), *[(0, ship['under'][0][1])], *ship['under'], (w, ship['under'][-1][1]), (w, 0)])
        if 'more' in ship: zone = np.maximum(zone, area(ship['more']))
        zone *= 1 - boxes('flags')
        dark = ship.get('dark', .22) # темнее — снасти; светлая ткань бывает и рыжеватой, тёмное и рыжее — дерево
        cloth = step(light, dark, dark + .14) * (1 - step(dull - .55 * np.clip(light - .4, 0, .3), .5, .62)) * (a > .5)
        cross = red * boxes('cross') * zone
        cloth = np.maximum(cloth, np.maximum(cross, boxes('cloth') * (light > .27) * zone)) * zone
        # Мелочь — снасти и блики на мачтах — не ткань; щели от снастей поверх ткани закрываются.
        solid = cv2.morphologyEx((cloth > .5).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
        _, parts, stats, _ = cv2.connectedComponentsWithStats(solid, connectivity=4)
        big = np.isin(parts, [i for i in range(1, len(stats)) if stats[i][4] > 60])
        cover = np.maximum(cloth, .8 * solid * (dull < .66)) * big * zone
        # Свет ткани меряется по соседней ткани: тёмный и светлый паруса получают одну краску, складки остаются.
        value = np.where(cross > .3, top * 1.02, light)
        near = lambda s: cv2.GaussianBlur(value * cover, (0, 0), s) / np.maximum(cv2.GaussianBlur(cover, (0, 0), s), .02)
        usual = np.percentile(light[cover > .8], 80)
        shade = value / (.35 * usual + .65 * near(16) * 1.08)
    flags = boxes('flags') * step(r - g, .06, .16) * (a > .3)
    cover = np.maximum(cover, flags)
    shade = np.where(flags > 0, top / .7, shade)
    if 'band' in ship:
        band = area(ship['band'])
        shade = np.where(band > 0, light / np.percentile(light[band > 0], 75), shade)
        cover = np.maximum(cover, band)
    out = np.dstack([np.clip(shade / 1.25, 0, 1), cross, np.zeros((h, w)), cover * a])
    out[cover < .02] = 0
    out = (out * 255).round().astype(np.uint8)
    out[..., 3] = np.where(out[..., 3] > 239, 255, out[..., 3])
    Image.fromarray(out).save(f'assets/sprites/ship-{name}-sail.webp', lossless=True, quality=100, method=6, exact=False)

if __name__ == '__main__':
    for name, ship in SHIPS.items(): mask(name, ship)
