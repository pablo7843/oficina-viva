//! Español o inglés: el del sistema, salvo que `OFICINA_LANG` diga otra cosa.

use std::sync::LazyLock;

/// `es-ES`, `en_US.UTF-8`… Los idiomas que no tenemos salen en inglés; sin datos o con `C`, en español.
fn is_english(tag: &str) -> bool {
    let name = tag.split(['-', '_', '.']).next().unwrap_or_default().to_ascii_lowercase();
    !matches!(name.as_str(), "" | "c" | "posix" | "es")
}

static ENGLISH: LazyLock<bool> = LazyLock::new(|| {
    // Las pruebas comprueban los textos en español, en cualquier equipo.
    let chosen = std::env::var("OFICINA_LANG").ok().filter(|v| !v.is_empty());
    !cfg!(test) && is_english(&chosen.or_else(sys_locale::get_locale).unwrap_or_default())
});

pub fn t<T>(es: T, en: T) -> T {
    if *ENGLISH { en } else { es }
}

#[cfg(test)]
mod tests {
    #[test]
    fn reconoce_el_idioma() {
        for (tag, english) in
            [("es-ES", false), ("es", false), ("en-GB", true), ("fr_FR.UTF-8", true), ("C.UTF-8", false), ("", false)]
        {
            assert_eq!(super::is_english(tag), english, "{tag}");
        }
    }
}
