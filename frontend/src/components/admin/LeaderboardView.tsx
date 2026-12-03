import { RefreshCwIcon, TrophyIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type { LeaderboardEntry } from "@/types/assessment"
import { cn } from "cn"

interface LeaderboardViewProps {
  leaderboard: LeaderboardEntry[]
  isLoading: boolean
  onRefresh: () => void
}

export function LeaderboardView({
  leaderboard,
  isLoading,
  onRefresh,
}: LeaderboardViewProps) {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-xl font-bold">Live Leaderboard</h2>
        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          disabled={isLoading}
        >
          <RefreshCwIcon
            data-icon="inline-start"
            className={cn(isLoading && "animate-spin")}
          />
          {isLoading ? "Refreshing..." : "Refresh"}
        </Button>
      </div>

      <Card className="overflow-hidden">
        {leaderboard.length === 0 ? (
          <Empty className="py-12">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <TrophyIcon />
              </EmptyMedia>
              <EmptyTitle>No submissions yet</EmptyTitle>
              <EmptyDescription>
                Participant scores will appear here as soon as solutions are
                submitted.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rank</TableHead>
                <TableHead>Roll Number</TableHead>
                <TableHead>Name</TableHead>
                <TableHead className="text-right">Total Score</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {leaderboard.map((user, idx) => (
                <TableRow key={user._id || idx}>
                  <TableCell className="font-bold">
                    {idx === 0
                      ? "🥇 1"
                      : idx === 1
                        ? "🥈 2"
                        : idx === 2
                          ? "🥉 3"
                          : idx + 1}
                  </TableCell>
                  <TableCell className="font-mono">
                    {user.rollNo || user.username || "-"}
                  </TableCell>
                  <TableCell className="font-medium">
                    {user.fullName || "-"}
                  </TableCell>
                  <TableCell className="text-right font-bold text-primary">
                    {user.score ?? user.totalScore ?? 0} XP
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  )
}
