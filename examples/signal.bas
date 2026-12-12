10 PRINT "POLAR SIGNAL"
20 PRINT "Send 9 power units across three channels."
30 PRINT "Each channel has a required minimum."
40 DIM P(3), M(3)
50 M(1)=2: M(2)=3: M(3)=1
60 PRINT
70 PRINT "North (min 2), East (min 3), Relay (min 1)"
80 INPUT "Allocation"; P(1),P(2),P(3)
90 GOSUB 200
100 IF T<>9 OR V=1 THEN 150
110 PRINT
120 PRINT "Transmission confirmed. Base is online."
130 PRINT "Spare power above minimum:";T-6
140 END
150 PRINT
160 PRINT "Allocation rejected. Try three whole numbers."
170 GOTO 60
200 T=0: V=0
210 FOR I=1 TO 3
220 T=T+P(I)
230 IF P(I)<M(I) OR INT(P(I))<>P(I) THEN V=1
240 NEXT I
250 RETURN
