function symbol(path: string) {
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="currentColor" fill-rule="evenodd" d="${path}"/></svg>`,
  };
}

const apple = symbol(
  "M12 6C12 3.5 14 1.4 16.8 1 16.8 3.6 14.8 6 12 6Z " +
  "M20.8 8.2C17 10.5 17.5 15.2 21.5 16.7 20.3 19.8 18.4 23 16.2 23 14.7 23 14 22.1 12.2 22.1 10.6 22.1 9.4 23 8.1 23 5.2 23 2.5 16.9 2.5 12.9 2.5 8.9 5 6.2 8.2 6.2 9.7 6.2 11 7.2 12 7.2 13 7.2 14.6 6.1 16.4 6.1 18.2 6.1 19.7 6.8 20.8 8.2Z",
);
const windows = symbol("M2 2H11V11H2ZM13 2H22V11H13ZM2 13H11V22H2ZM13 13H22V22H13Z");
const penguin = symbol(
  "M12 1C8 1 7 4 7 7 7 10 3 13 3 17L1 21 8 23 10 21H14L16 23 23 21 21 17C21 13 17 10 17 7 17 4 16 1 12 1Z " +
  "M9 6A1 1 0 1 0 11 6A1 1 0 1 0 9 6ZM13 6A1 1 0 1 0 15 6A1 1 0 1 0 13 6Z " +
  "M9 8.5L12 7 15 8.5 12 10Z M9 10.5Q12 13 15 10.5C16 13 19 18 15 19H9C5 18 8 13 9 10.5Z",
);

export function systemIcon(system: string) {
  switch (system) {
    case "macOS": return apple;
    case "Windows": return windows;
    case "Linux": return penguin;
    case "FreeBSD": return "Terminal";
    case "기타": return "Monitor";
    default: return "CircleHelp";
  }
}
