import { result } from './result.js';

export default {
  id: 'links',
  weight: 6,
  run({ page, linkType }) {
    let internal = 0;
    let external = 0;
    for (const link of page.links) {
      const type = linkType(link.href);
      if (type === true) internal++;
      if (type === false) external++;
    }
    const details = { internal, external };
    if (internal && external) return result('pass', 'تتضمّن الصفحة روابط داخلية وخارجية.', 'The page has internal and external links.', details);
    if (internal || external) return result('warn', 'أضف رابطًا من النوع المفقود، الداخلي أو الخارجي.', 'Add the missing type of link, internal or external.', details);
    return result('fail', 'أضف رابطًا داخليًا وآخر خارجيًا على الأقل.', 'Add at least one internal link and one external link.', details);
  }
};
