UPDATE site_settings SET
  draft=jsonb_build_object('bannerImage','','bannerAlt','','bannerVideo','')||draft,
  published=jsonb_build_object('bannerImage','','bannerAlt','','bannerVideo','')||published
WHERE key='content';
