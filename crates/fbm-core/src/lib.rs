pub fn app_name() -> &'static str {
    "Fretboard Master"
}

#[cfg(test)]
mod tests {
    use super::app_name;

    #[test]
    fn app_name_is_stable() {
        assert_eq!(app_name(), "Fretboard Master");
    }
}
