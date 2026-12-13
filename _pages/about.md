---
permalink: /
title: ""
excerpt: ""
author_profile: true
redirect_from: 
  - /about/
  - /about.html
---

{% assign zh = false %}{% if page.lang == 'zh-CN' %}{% assign zh = true %}{% endif %}
{% capture intro %}{% include_relative include/intro.md %}{% endcapture %}
{% include hero.html %}
{% include research.html %}

<section class="news">
  <h2 class="rule">{% if zh %}最新动态{% else %}News{% endif %}</h2>
  {% include_relative include/news.md %}
</section>

<section class="selected" id="selected-publications" markdown="1">
  <div class="section-head">
    <h2 class="rule">{% if zh %}精选论文{% else %}Selected Publications{% endif %}</h2>
    <a href="{{ page.url | append: 'publications/' | relative_url }}">{% if zh %}全部论文{% else %}All publications{% endif %} →</a>
  </div>

{% include_relative include/selected.md %}

</section>

{% include metrics.html %}
