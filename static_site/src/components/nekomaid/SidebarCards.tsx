import {
  Box,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Stack,
  Typography,
} from "@mui/material";

export function PaypalDonateCard() {
  return (
    <Paper variant="outlined" sx={{ borderRadius: 2, p: 2.5 }}>
      <Box
        component="form"
        action="https://www.paypal.com/cgi-bin/webscr"
        method="post"
        target="_top"
      >
        <Stack spacing={2}>
          <Box>
            <Typography fontWeight={900} variant="h6">
              神秘的捐款箱
            </Typography>
            <Typography color="text.secondary" variant="body2">
              如果這個工具對你有幫助，可以用 PayPal 支持維護。
            </Typography>
          </Box>

          <input type="hidden" name="cmd" value="_s-xclick" />
          <input type="hidden" name="hosted_button_id" value="PQH4RC8VG585W" />
          <input type="hidden" name="currency_code" value="TWD" />
          <input type="hidden" name="charset" value="utf-8" />
          <input type="hidden" name="on0" value="捐款數目" />

          <FormControl fullWidth>
            <InputLabel id="paypal-donate-label">捐款數目</InputLabel>
            <Select
              labelId="paypal-donate-label"
              id="paypal_donate"
              name="os0"
              label="捐款數目"
              defaultValue="60"
            >
              <MenuItem value="60">60 NT$60 TWD</MenuItem>
              <MenuItem value="100">100 NT$100 TWD</MenuItem>
              <MenuItem value="150">150 NT$150 TWD</MenuItem>
              <MenuItem value="300">300 NT$300 TWD</MenuItem>
            </Select>
          </FormControl>

          <Button type="submit" variant="outlined">
            使用 PayPal 捐贈
          </Button>
          <Box
            component="img"
            alt=""
            src="https://www.paypalobjects.com/zh_TW/i/scr/pixel.gif"
            sx={{ height: 1, width: 1 }}
          />
        </Stack>
      </Box>
    </Paper>
  );
}
