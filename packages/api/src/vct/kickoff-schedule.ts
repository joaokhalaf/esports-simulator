export function kickoffPollInterval(now: Date) {
	return now >= new Date("2027-01-13T00:00:00Z") &&
		now <= new Date("2027-02-09T00:00:00Z")
		? 5 * 60_000
		: 6 * 60 * 60_000;
}
