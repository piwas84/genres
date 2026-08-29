/* Lampa.plugin — Жанри UA v6 (автооновлення новинок з часом) */
(function () {
    'use strict';

    if (window.__genres_ua_plugin_v6) return;
    window.__genres_ua_plugin_v6 = true;

    function wait(cb) {
        if (window.Lampa && Lampa.Api && Lampa.ContentRows) cb();
        else setTimeout(function () { wait(cb); }, 120);
    }

    wait(function () {

        function setting(name, def) {
            var v = Lampa.Storage.get(name, def);
            if (v === 'true') return true;
            if (v === 'false') return false;
            return (v === undefined || v === null) ? def : v;
        }

        function today() {
            return new Date().toISOString().slice(0, 10);
        }

        /** Ключ доби — щоб кеш не «залипав» назавжди */
        function dayKey() {
            return today();
        }

        function pluginOn() {
            return setting('genres_ua_enable', true) !== false;
        }

        var GAIDAI_ID = 1190421;

        // ===== РОЗДІЛ: ФІЛЬМИ =====
        // dynamicDates: true — дати підставляються при КОЖНОМУ запиті
        var MOVIE_ROWS = [
            { key: 'gua_m_new', title: 'Нові фільми', def: true, type: 'movie',
              sort: 'primary_release_date.desc', dynamicDates: true,
              filter: { 'vote_count.gte': '20', include_adult: 'false' } },
            { key: 'gua_m_comedy',     title: 'Комедії',        def: true,  type: 'movie', genre: 35 },
            { key: 'gua_m_action',     title: 'Бойовики',       def: true,  type: 'movie', genre: 28 },
            { key: 'gua_m_thriller',   title: 'Трилери',        def: true,  type: 'movie', genre: 53 },
            { key: 'gua_m_drama',      title: 'Драми',          def: true,  type: 'movie', genre: 18 },
            { key: 'gua_m_family',     title: 'Сімейні',        def: true,  type: 'movie', genre: 10751 },
            { key: 'gua_m_horror',     title: 'Жахи',           def: true,  type: 'movie', genre: 27 },
            { key: 'gua_m_scifi',      title: 'Фантастика',     def: true,  type: 'movie', genre: 878 },
            { key: 'gua_m_fantasy',    title: 'Фентезі',        def: true,  type: 'movie', genre: 14 },
            { key: 'gua_m_adventure',  title: 'Пригоди',        def: true,  type: 'movie', genre: 12 },
            { key: 'gua_m_crime',      title: 'Кримінал',       def: true,  type: 'movie', genre: 80 },
            { key: 'gua_m_animation',  title: 'Мультфільми',    def: true,  type: 'movie', genre: 16 },
            { key: 'gua_m_romance',    title: 'Мелодрами',      def: true,  type: 'movie', genre: 10749 },
            { key: 'gua_m_mystery',    title: 'Детективи',      def: false, type: 'movie', genre: 9648 },
            { key: 'gua_m_war',        title: 'Військові',      def: false, type: 'movie', genre: 10752 },
            { key: 'gua_m_history',    title: 'Історичні',      def: false, type: 'movie', genre: 36 },
            { key: 'gua_m_doc',        title: 'Документальні',  def: false, type: 'movie', genre: 99 },
            { key: 'gua_m_music',      title: 'Музичні',        def: false, type: 'movie', genre: 10402 },
            { key: 'gua_m_western',    title: 'Вестерни',       def: false, type: 'movie', genre: 37 },
            { key: 'gua_m_gaidai', title: 'Комедії Гайдая', def: true, type: 'movie',
              sort: 'primary_release_date.desc',
              filter: { with_people: String(GAIDAI_ID), include_adult: 'false' } }
        ];

        // ===== РОЗДІЛ: СЕРІАЛИ =====
        var SERIES_ROWS = [
            { key: 'gua_s_ua', title: 'Українські серіали', def: true, type: 'tv',
              sort: 'first_air_date.desc', dynamicDates: true,
              filter: { with_origin_country: 'UA', include_adult: 'false', include_null_first_air_dates: 'false' } },
            { key: 'gua_s_ru', title: 'Російські серіали', def: true, type: 'tv',
              sort: 'first_air_date.desc', dynamicDates: true,
              filter: { with_origin_country: 'RU', with_original_language: 'ru', include_adult: 'false', 'vote_count.gte': '10' } },
            { key: 'gua_s_other', title: 'Серіали інших студій', def: true, type: 'tv',
              sort: 'popularity.desc',
              filter: { without_origin_country: 'UA|RU', include_adult: 'false', 'vote_count.gte': '30' } },
            { key: 'gua_s_popular', title: 'Популярні серіали', def: false, type: 'tv',
              sort: 'popularity.desc',
              filter: { include_adult: 'false', 'vote_count.gte': '50' } },
            { key: 'gua_s_top', title: 'Найкращі серіали', def: false, type: 'tv',
              sort: 'vote_average.desc',
              filter: { include_adult: 'false', 'vote_count.gte': '80' } },
            { key: 'gua_s_airing', title: 'Зараз виходять', def: true, type: 'tv',
              sort: 'popularity.desc',
              filter: { with_status: '0', include_adult: 'false' } }
        ];

        var ALL_ROWS = MOVIE_ROWS.concat(SERIES_ROWS);

        // Кеш відповідей TMDB у пам'яті (скидається щодня / примусово)
        var memCache = {};
        var lastDay = dayKey();

        function clearMemCache() {
            memCache = {};
            lastDay = dayKey();
            console.log('[Genres UA] cache cleared for', lastDay);
        }

        function ensureFreshDay() {
            if (dayKey() !== lastDay) clearMemCache();
        }

        function buildUrl(r) {
            ensureFreshDay();
            var media = r.type === 'tv' ? 'tv' : 'movie';
            var q = 'discover/' + media + '?sort_by=' + (r.sort || 'popularity.desc');

            if (r.filter) {
                for (var k in r.filter) {
                    q += '&' + k + '=' + encodeURIComponent(r.filter[k]);
                }
            } else if (r.genre) {
                q += '&with_genres=' + r.genre +
                     '&include_adult=false&vote_count.gte=40';
            }

            // Актуальна дата «сьогодні» при кожному запиті
            if (r.dynamicDates || r.genre) {
                if (media === 'movie') q += '&primary_release_date.lte=' + today();
                else q += '&first_air_date.lte=' + today();
            }

            q += '&language=uk';
            // Анти-кеш на добу (TMDB/CDN і Lampa)
            q += '&_d=' + dayKey();
            return q;
        }

        // ===== SETTINGS =====
        if (Lampa.SettingsApi) {
            try {
                Lampa.SettingsApi.addComponent({
                    component: 'genres_ua',
                    name: 'Жанри UA',
                    icon: '<svg viewBox="0 0 100 100"><rect x="12" y="12" width="76" height="76" rx="22" fill="none" stroke="currentColor" stroke-width="6"/><text x="50" y="58" text-anchor="middle" font-size="26" font-weight="700" fill="currentColor">UA</text></svg>'
                });

                Lampa.SettingsApi.addParam({
                    component: 'genres_ua',
                    param: { name: 'genres_ua_enable', type: 'trigger', default: true },
                    field: { name: 'Увімкнути плагін', description: 'Ряди на головній + пункт меню' }
                });

                Lampa.SettingsApi.addParam({
                    component: 'genres_ua',
                    param: { name: 'genres_ua_on_main', type: 'trigger', default: true },
                    field: { name: 'Ряди на головній', description: 'Показувати рядки на головній сторінці' }
                });

                Lampa.SettingsApi.addParam({
                    component: 'genres_ua',
                    param: {
                        name: 'genres_ua_limit',
                        type: 'select',
                        values: { '10': '10', '15': '15', '20': '20', '24': '24', '30': '30' },
                        default: '20'
                    },
                    field: { name: 'Карток у ряді' }
                });

                Lampa.SettingsApi.addParam({
                    component: 'genres_ua',
                    param: {
                        name: 'genres_ua_refresh_h',
                        type: 'select',
                        values: {
                            '1': 'Щогодини',
                            '3': 'Кожні 3 год',
                            '6': 'Кожні 6 год',
                            '12': 'Кожні 12 год',
                            '24': 'Раз на добу'
                        },
                        default: '6'
                    },
                    field: {
                        name: 'Автооновлення',
                        description: 'Як часто підтягувати нові релізи (при відкритті головної)'
                    }
                });

                Lampa.SettingsApi.addParam({
                    component: 'genres_ua',
                    param: { name: 'genres_ua_sec_movies', type: 'title' },
                    field: { name: '— Фільми —' }
                });
                MOVIE_ROWS.forEach(function (r) {
                    Lampa.SettingsApi.addParam({
                        component: 'genres_ua',
                        param: { name: r.key, type: 'trigger', default: r.def },
                        field: { name: r.title }
                    });
                });

                Lampa.SettingsApi.addParam({
                    component: 'genres_ua',
                    param: { name: 'genres_ua_sec_series', type: 'title' },
                    field: { name: '— Серіали —' }
                });
                SERIES_ROWS.forEach(function (r) {
                    Lampa.SettingsApi.addParam({
                        component: 'genres_ua',
                        param: { name: r.key, type: 'trigger', default: r.def },
                        field: { name: r.title }
                    });
                });
            } catch (e) {
                console.log('[Genres UA] settings error', e);
            }
        }

        function normalize(results) {
            var list = results || [];
            var seen = {};
            return list.filter(function (c) {
                if (!c) return false;
                var key = (c.id || '') + '_' + (c.media_type || c.name || c.title || '');
                if (seen[key]) return false;
                seen[key] = true;
                c.promo = c.overview;
                c.promo_title = c.name || c.title;
                return true;
            });
        }

        function cacheTtlMs() {
            var h = parseInt(setting('genres_ua_refresh_h', '6'), 10) || 6;
            return h * 3600 * 1000;
        }

        function loadRow(title, url, ready) {
            ensureFreshDay();

            var now = Date.now();
            var entry = memCache[url];
            if (entry && (now - entry.ts) < cacheTtlMs()) {
                ready(entry.data);
                return;
            }

            Lampa.Api.list(
                { source: 'tmdb', url: url },
                function (json) {
                    json = json || {};
                    var lim = parseInt(setting('genres_ua_limit', 20), 10) || 20;
                    json.results = normalize(json.results).slice(0, lim);
                    json.title = title;
                    json.name = title;
                    memCache[url] = { ts: Date.now(), data: json };
                    ready(json);
                },
                function () {
                    ready({ title: title, name: title, results: [] });
                }
            );
        }

        // ===== РЯДИ НА ГОЛОВНІЙ =====
        ALL_ROWS.forEach(function (r, i) {
            Lampa.ContentRows.add({
                name: r.key,
                title: r.title,
                screen: ['main'],
                index: 40 + i,
                call: function () {
                    if (!pluginOn()) return [];
                    if (setting('genres_ua_on_main', true) === false) return [];
                    if (setting(r.key, r.def) === false) return [];
                    return function (ready) {
                        loadRow(r.title, buildUrl(r), ready);
                    };
                }
            });
        });

        // ===== ВІДКРИТТЯ КАТЕГОРІЇ =====
        function openCategory(r) {
            var media = r.type === 'tv' ? 'tv' : 'movie';
            var filter = {};
            if (r.filter) {
                for (var k in r.filter) filter[k] = r.filter[k];
            } else if (r.genre) {
                filter.with_genres = String(r.genre);
                filter.include_adult = 'false';
                filter['vote_count.gte'] = '40';
            }
            if (r.dynamicDates || r.genre) {
                if (media === 'movie') filter['primary_release_date.lte'] = today();
                else filter['first_air_date.lte'] = today();
            }

            Lampa.Activity.push({
                url: 'discover/' + media,
                title: r.title || 'Жанри UA',
                component: 'category_full',
                source: 'tmdb',
                page: 1,
                sort_by: r.sort || 'popularity.desc',
                card_type: true,
                filter: filter
            });
        }

        // ===== МЕНЮ =====
        function openMenu() {
            if (!pluginOn()) return;
            var items = [];
            items.push({ title: '— Фільми —', disabled: true });
            MOVIE_ROWS.forEach(function (r) {
                if (setting(r.key, r.def) === false) return;
                items.push({ title: r.title, row: r });
            });
            items.push({ title: '— Серіали —', disabled: true });
            SERIES_ROWS.forEach(function (r) {
                if (setting(r.key, r.def) === false) return;
                items.push({ title: r.title, row: r });
            });
            if (items.length <= 2) {
                items = ALL_ROWS.map(function (r) {
                    return { title: r.title, row: r };
                });
            }
            if (Lampa.Select && Lampa.Select.show) {
                Lampa.Select.show({
                    title: 'Жанри UA',
                    items: items,
                    onSelect: function (a) {
                        if (a.disabled || !a.row) return;
                        openCategory(a.row);
                    },
                    onBack: function () {
                        try { Lampa.Controller.toggle('menu'); } catch (e) {}
                    }
                });
            } else if (items[0] && items[0].row) {
                openCategory(items[0].row);
            }
        }

        var menuAdded = false;
        function addMenu() {
            if (menuAdded || !pluginOn()) return;
            if (!Lampa.Menu || typeof Lampa.Menu.addButton !== 'function') return;
            try {
                var html = Lampa.Menu.render && Lampa.Menu.render();
                if (html && html.find) {
                    var exists = false;
                    html.find('.menu__item').each(function () {
                        var t = (($(this).find('.menu__text').text() || '')).toLowerCase();
                        if (t.indexOf('жанри ua') >= 0 || t.indexOf('жанри уа') >= 0) exists = true;
                    });
                    if (exists) { menuAdded = true; return; }
                }
            } catch (e) {}
            try {
                var icon = '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><rect x="3" y="3" width="18" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="2"/><text x="12" y="16" text-anchor="middle" font-size="7" font-weight="700" fill="currentColor">UA</text></svg>';
                Lampa.Menu.addButton(icon, 'Жанри UA', openMenu);
                menuAdded = true;
            } catch (e) {
                console.log('[Genres UA] menu error', e);
            }
        }

        if (Lampa.Listener) {
            Lampa.Listener.follow('menu', function (e) {
                if (e.type === 'start' || e.type === 'end') setTimeout(addMenu, 80);
            });

            // Новий день або протермінований TTL → скинути кеш при поверненні на головну
            Lampa.Listener.follow('activity', function (e) {
                if (!e || (e.type !== 'start' && e.type !== 'archive')) return;
                try {
                    var act = Lampa.Activity.active && Lampa.Activity.active();
                    if (!act) return;
                    var comp = act.component || '';
                    if (comp === 'main' || comp === 'category') {
                        ensureFreshDay();
                        var last = parseInt(Lampa.Storage.get('genres_ua_last_refresh', '0'), 10) || 0;
                        if (Date.now() - last > cacheTtlMs()) {
                            clearMemCache();
                            Lampa.Storage.set('genres_ua_last_refresh', String(Date.now()));
                        }
                    }
                } catch (err) {}
            });

            // Після повного старту додатку — свіжий день
            Lampa.Listener.follow('app', function (e) {
                if (e && e.type === 'ready') {
                    ensureFreshDay();
                    Lampa.Storage.set('genres_ua_last_refresh', String(Date.now()));
                }
            });
        }

        setTimeout(addMenu, 1500);
        setTimeout(addMenu, 3500);

        // Періодична перевірка зміни доби (коли Lampa довго відкрита)
        setInterval(function () {
            ensureFreshDay();
        }, 15 * 60 * 1000);

        console.log('[Genres UA] v6 — автооновлення новинок, TTL + дата в запиті');
    });
})();
