<?php
declare(strict_types=1);

/**
 * Чистит SVG: убирает script, foreignObject, обработчики on*, внешние ссылки и javascript:.
 * Возвращает null, если файл не похож на SVG.
 */
function sanitize_svg(string $src): ?string
{
    if (stripos($src, '<!ENTITY') !== false || stripos($src, '<!DOCTYPE') !== false) {
        return null; // XXE и «бомбы» сущностей
    }
    $prev = libxml_use_internal_errors(true);
    $doc = new DOMDocument();
    $ok = $doc->loadXML($src, LIBXML_NONET);
    libxml_use_internal_errors($prev);
    if (!$ok || !$doc->documentElement || strtolower($doc->documentElement->localName) !== 'svg') {
        return null;
    }
    $banned = ['script', 'foreignobject', 'iframe', 'embed', 'object', 'audio', 'video', 'handler', 'listener'];
    $xp = new DOMXPath($doc);
    foreach (iterator_to_array($xp->query('//*')) as $el) {
        /** @var DOMElement $el */
        if (in_array(strtolower($el->localName), $banned, true)) {
            $el->parentNode->removeChild($el);
            continue;
        }
        foreach (iterator_to_array($el->attributes) as $attr) {
            $name = strtolower($attr->nodeName);
            $val = trim($attr->nodeValue ?? '');
            $isLink = $name === 'href' || $name === 'xlink:href' || substr($name, -5) === ':href';
            if (strpos($name, 'on') === 0
                || ($isLink && $val !== '' && $val[0] !== '#' && stripos($val, 'data:image/') !== 0)
                || preg_match('/javascript:|url\s*\(\s*["\']?\s*(https?:|\/\/)/i', $val)) {
                $el->removeAttributeNode($attr);
            }
        }
        if (strtolower($el->localName) === 'style') {
            $el->nodeValue = preg_replace('/@import[^;]+;?|url\s*\([^)]*\)/i', '', $el->nodeValue ?? '');
        }
    }
    return $doc->saveXML($doc->documentElement);
}
